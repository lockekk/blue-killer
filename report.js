const api = globalThis.browser ?? globalThis.chrome;
const main = document.querySelector('main');
const button = document.querySelector('button');
const importTab = location.hash === '#import-tab';
const importFile = document.querySelector('#importFile');
if (importTab) document.body.classList.add('importing');
document.querySelector('#version').textContent = 'v' + api.runtime.getManifest().version;

// Native browser prompts may be suppressed inside toolbar popups.
function ask(question, action) {
  const dialog = document.querySelector('dialog');
  const cancel = document.querySelector('#cancel');
  const approve = document.querySelector('#approve');
  document.querySelector('#question').textContent = t(question);
  cancel.textContent = t('Cancel');
  approve.textContent = t(action);
  return new Promise(resolve => {
    // A queued close event from an earlier attempt must never answer a new prompt.
    function finish(approved) {
      dialog.close();
      resolve(approved);
    }
    cancel.onclick = () => finish(false);
    approve.onclick = () => finish(true);
    dialog.oncancel = event => {
      event.preventDefault();
      finish(false);
    };
    dialog.showModal();
  });
}

function add(parent, tag, text = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  parent.append(el);
  return el;
}

function quoteLink(parent, url) {
  const link = add(parent, 'a', t('Open quoted post'));
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  add(parent, 'br');
}

function render(posts) {
  button.hidden = true;
  button.textContent = t('Copy summary');
  if (!posts.length) {
    main.textContent = t('No posts loaded yet. Open a timeline or thread and check again.');
    return;
  }
  const wasOpen = main.querySelector('details')?.open ?? false;
  main.replaceChildren();
  const report = add(main, 'details');
  report.open = wasOpen;
  const totals = new Map();
  const matched = [], visible = [];
  for (const post of posts) {
    const {label} = post;
    const safe = label.replace(/Keyword “[\s\S]*/u, 'Keyword');
    totals.set(reasonText(safe), (totals.get(reasonText(safe)) ?? 0) + 1);
    (post.reason?.startsWith('match-') ? matched : visible).push(post);
  }
  const heading = add(report, 'summary', language.value === 'zh' ? `已加载 ${posts.length} 条，匹配 ${matched.length} 条` : matched.length + ' matched of ' + posts.length + ' loaded');
  const hidden = matched.filter(p => p.hidden).length;
  const matches = matched.length - hidden;
  add(report, 'p', language.value === 'zh' ? `已隐藏 ${hidden} 条 · 保持显示 ${matches} 条` : hidden + ' hidden · ' + matches + ' kept visible');
  const summary = ['blue-killer', heading.textContent, ...Array.from(totals, ([k,v]) => k + ': ' + v)].join('\n');
  button.hidden = false;
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      button.textContent = t('Copied');
    } catch {
      const field = add(main, 'textarea');
      field.value = summary;
      field.select();
      button.textContent = t('Press ⌘C');
    }
  };
  function row(parent, post) {
    const item = add(parent, 'article');
    const line = add(item, 'section');
    add(line, 'strong', post.handle || t('Post') + ' ' + (posts.indexOf(post) + 1));
    add(line, 'small', reasonText(post.label));
    add(item, 'p', post.text || t('No text preview available'));
    if (post.quoteUrl) quoteLink(item, post.quoteUrl);
    if (!post.id) add(item, 'p', t('Post URL unavailable'));
    if (post.id) {
      const link = add(item, 'a', t('Open on X'));
      link.href = 'https://x.com/i/status/' + post.id;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
  }
  matched.forEach(post => row(report, post));
  if (visible.length) {
    const details = add(report, 'details');
    add(details, 'summary', language.value === 'zh' ? `查看 ${visible.length} 条未匹配的原因` : 'Why ' + visible.length + ' didn’t match');
    visible.forEach(post => row(details, post));
  }
}

const form = document.querySelector('form');
const enabled = document.querySelector('#enabled');
const list = document.querySelector('#groups');
const statusLine = document.querySelector('[role=status]');
function renumber() {
  Array.from(list.children).forEach((row, i) => {
    const title = t('Rule') + ' ' + (i + 1);
    row.querySelector('strong').textContent = title;
    row.setAttribute('aria-label', title);
  });
}
function addRule(group) {
  const row = add(list, 'fieldset');
  const bar = add(row, 'section');
  add(bar, 'strong');
  const remove = add(bar, 'button', t('Remove'));
  remove.type = 'button';
  remove.onclick = () => { row.remove(); renumber(); };
  const grid = add(row, 'div');
  grid.className = 'grid';
  for (const [key, names] of Object.entries(conditions)) {
    const label = add(grid, 'label');
    const box = add(label, 'input');
    box.type = 'checkbox';
    box.value = key;
    box.checked = group.keys.includes(key);
    label.append(t(names[0]));
  }
  renumber();
}
function edit(groups) {
  list.replaceChildren();
  groups.forEach(addRule);
}
document.querySelector('#new').onclick = () => addRule({keys:[]});
const hideDirect = document.querySelector('#hideDirect');
const skipHistoryLists = document.querySelector('#skipHistoryLists');
const grok = document.querySelector('#grok');
const premium = document.querySelector('#premium');
const exceptions = document.querySelector('#exceptions');
const words = document.querySelector('#words');
document.querySelector('#reset').onclick = () => {
  hideDirect.checked = true;
  skipHistoryLists.checked = true;
  grok.checked = premium.checked = true;
  words.value = exceptions.value = '';
  edit(defaults);
};

let tab;
let revision = 0;
async function refresh() {
  const request = ++revision;
  if (!enabled.checked) {
    button.hidden = true;
    main.textContent = t('Filters off');
    return;
  }
  try {
    const {posts, saveError, historyFull, excluded} = await api.tabs.sendMessage(tab.id, {type:'snapshot'});
    if (request !== revision) return;
    if (excluded) {
      button.hidden = true;
      main.textContent = t('Filtering skipped on this page.');
      return;
    }
    render(posts);
    if (historyFull) statusLine.textContent = t('History paused. Copy and clear saved matches to resume.');
    else if (saveError) statusLine.textContent = t('Could not save matches. Copy history and free local storage.');
  } catch {
    if (request !== revision) return;
    button.hidden = true;
    main.textContent = t('Open X and refresh the tab, then try again.');
  }
}
enabled.onchange = async () => {
  const next = enabled.checked;
  statusLine.textContent = '';
  try {
    await api.storage.local.set({enabled:next});
  } catch {
    enabled.checked = !next;
    statusLine.textContent = t('Could not save filters. Try again.');
  }
  await refresh();
};
function readGroups() {
  return Array.from(list.children, row => ({
    keys: Array.from(row.querySelectorAll(':checked[type=checkbox]'), box => box.value)
  }));
}
form.onsubmit = async event => {
  event.preventDefault();
  const groups = readGroups();
  try {
    const keywords = entries(words);
    const config = {groups, keywords, hideDirect:hideDirect.checked, exceptions:entries(exceptions), grok:grok.checked, premium:premium.checked,
      skipHistoryLists:skipHistoryLists.checked};
    await saveSettings(config);
    document.querySelector('#menu').open = false;
    statusLine.textContent = config.grok || config.premium || keywords.length || groups.some(g => g.keys.length) ? t('Rules saved') : t('All filters off');
    await refresh();
  } catch {
    statusLine.textContent = t('Could not save filters. Try again.');
  }
};
(async () => {
  [tab] = await api.tabs.query({active:true, currentWindow:true});
  const saved = await api.storage.local.get([...preferenceKeys,'language','enabled']);
  enabled.checked = saved.enabled !== false;
  enabled.disabled = false;
  language.value = saved.language === 'en' ? 'en' : 'zh';
  localizeUI();
  if (importTab) {
    language.hidden = true;
    importFile.textContent = t('Choose JSON file');
    importFile.hidden = importFile.disabled = false;
    return;
  }
  await showTotal();
  const config = settings(saved);
  hideDirect.checked = config.hideDirect;
  skipHistoryLists.checked = config.skipHistoryLists;
  grok.checked = config.grok;
  premium.checked = config.premium;
  exceptions.value = config.exceptions.join('\n');
  words.value = config.keywords.join('\n');
  edit(config.groups);
  await refresh();
})();

const historyPanel = document.querySelector('#history');
const records = document.querySelector('#records');
const copy = document.querySelector('#copy');
const clear = document.querySelector('#clear');
const pages = document.querySelector('#pages');
const previous = document.querySelector('#previous');
const next = document.querySelector('#next');
const pageSize = 40;
let generation = 0, historyKeys = [], offset = 0;

// Keep only the ordered keys between pages. Stop pending reads on collapse.
async function readHistory(keys, version, visit) {
  for (let i = 0; i < keys.length; i += 200) {
    const batch = keys.slice(i, i + 200);
    const saved = await api.storage.local.get(batch);
    if (version !== generation) return;
    for (const key of batch) if (saved[key]) visit(key, saved[key]);
  }
}
function resetHistory() {
  generation++;
  historyKeys = [];
  records.replaceChildren();
  pages.hidden = true;
  copy.disabled = clear.disabled = true;
  copy.textContent = t('Copy history');
}
async function showHistory() {
  resetHistory();
  const version = generation;
  const ids = (await api.storage.local.getKeys()).filter(k => k.startsWith('match:'));
  if (version !== generation) return;
  const index = [];
  await readHistory(ids, version, (key, item) => index.push({key, time:item.time}));
  if (version !== generation) return;
  historyKeys = index.sort((a,b) => b.time - a.time).map(item => item.key);
  if (!historyKeys.length) {
    add(records, 'p', t('No saved matches yet.'));
    return;
  }
  await showPage(0);
}
async function showPage(start) {
  const version = generation;
  previous.disabled = next.disabled = true;
  const keys = historyKeys.slice(start, start + pageSize);
  const saved = await api.storage.local.get(keys);
  if (version !== generation) return;
  offset = start;
  records.replaceChildren();
  records.scrollTop = 0;
  for (const key of keys) {
    if (!saved[key]) continue;
    const {time,url,label,quoteUrl} = saved[key];
    const row = add(records, 'article');
    add(row, 'small', new Date(time).toLocaleString(document.documentElement.lang));
    add(row, 'p', reasonText(label));
    if (quoteUrl) quoteLink(row, quoteUrl);
    const link = add(row, 'a', url);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  const total = historyKeys.length;
  pages.hidden = total <= pageSize;
  pages.querySelector('span').textContent = (start+1) + '–' + (start+keys.length) + ' / ' + total;
  previous.disabled = !start;
  next.disabled = start + pageSize >= total;
  copy.disabled = clear.disabled = false;
}
function historyError(error) {
  console.error(error);
  resetHistory();
  add(records, 'p', 'Could not load history. Reopen to retry.');
}
previous.onclick = () => showPage(offset - pageSize).catch(historyError);
next.onclick = () => showPage(offset + pageSize).catch(historyError);
historyPanel.ontoggle = () => {
  if (historyPanel.open) showHistory().catch(historyError);
  else resetHistory();
};
copy.onclick = async () => {
  const version = generation;
  copy.disabled = clear.disabled = previous.disabled = next.disabled = true;
  records.querySelector('textarea')?.remove();
  const lines = [];
  try {
    await readHistory(historyKeys, version, (_, {time,url,label,quoteUrl}) => {
      lines.push([new Date(time).toISOString(),url,reasonText(label),quoteUrl ?? ""].join('\t'));
    });
    if (version !== generation) return;
    const data = lines.join('\n');
    try {
      await navigator.clipboard.writeText(data);
      if (version === generation) copy.textContent = t('Copied');
    } catch {
      if (version !== generation) return;
      const field = add(records, 'textarea');
      field.value = data;
      field.select();
    }
  } catch (error) {
    historyError(error);
  } finally {
    if (version === generation) {
      copy.disabled = clear.disabled = false;
      previous.disabled = !offset;
      next.disabled = offset + pageSize >= historyKeys.length;
    }
  }
};
clear.onclick = async () => {
  if (!await ask('Delete all saved matches from this device?', 'Clear history')) return;
  resetHistory();
  try {
    const keys = (await api.storage.local.getKeys()).filter(k => k.startsWith('match:'));
    await api.storage.local.remove(keys);
    statusLine.textContent = "";
    if (historyPanel.open) await showHistory();
  } catch (error) {
    statusLine.textContent = t('Could not clear history. Reopen to retry.');
    console.error(error);
  }
};

async function showTotal() {
  const keys = await api.storage.local.getKeys();
  historyPanel.querySelector('summary').textContent = t('Saved matches') + ' · ' + keys.filter(k => k.startsWith('match:')).length;
}
api.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || importTab) return;
  if (changes.enabled && enabled.checked !== (changes.enabled.newValue !== false)) {
    enabled.checked = changes.enabled.newValue !== false;
    refresh();
  }
  if (Object.keys(changes).some(k => k.startsWith('match:'))) showTotal();
});
language.onchange = async () => {
  localizeUI();
  edit(readGroups());
  statusLine.textContent = '';
  try {
    await api.storage.local.set({language: language.value});
  } catch {
    statusLine.textContent = t('Could not save language.');
  }
  await showTotal();
  if (historyPanel.open) await showHistory();
  await refresh();
};

function entries(field) {
  return [...new Set(field.value.split(/[,，\n]/).map(s => s.trim()).filter(Boolean))];
}

async function saveSettings(config) {
  await api.storage.local.set(config);
  const saved = await api.storage.local.get(Object.keys(config));
  for (const key of Object.keys(config)) {
    if (JSON.stringify(saved[key]) !== JSON.stringify(config[key])) throw Error('Storage verification failed');
  }
}

document.querySelector('#export').onclick = async () => {
  try {
    const saved = await api.storage.local.get([...preferenceKeys,'language']);
    const data = {format:'blue-killer-1', ...settings(saved), language:saved.language ?? 'zh'};
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)], {type:'application/json'}));
    link.download = 'blue-killer-settings.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 15000);
  } catch {
    statusLine.textContent = t('Could not export settings.');
  }
};

function readBackup(data) {
  const {format,language,groups,keywords,exceptions,grok,premium,hideDirect=true,skipHistoryLists=true} = data;
  const listValid = list => Array.isArray(list) && list.every(s => typeof s === 'string' && s.trim() !== '');
  if (format !== 'blue-killer-1' || !['en','zh'].includes(language) ||
      !listValid(keywords) || !listValid(exceptions) ||
      typeof skipHistoryLists !== 'boolean' ||
      typeof hideDirect !== 'boolean' || typeof grok !== 'boolean' || typeof premium !== 'boolean' ||
      !Array.isArray(groups) || !groups.every(g => Array.isArray(g.keys) &&
        g.keys.every(k => typeof k === 'string' && Object.hasOwn(conditions,k)))) {
    throw Error('Invalid settings');
  }
  return {language,groups:groups.map(g => ({keys:g.keys})),keywords,exceptions,grok,premium,hideDirect,skipHistoryLists};
}
const backup = document.querySelector('#backup');
importFile.onclick = () => backup.click();
document.querySelector('#import').onclick = async () => {
  // Firefox may close the popup as soon as the file picker takes focus.
  if (location.protocol !== 'moz-extension:') return backup.click();
  try {
    await api.tabs.create({url:api.runtime.getURL('report.html#import-tab')});
    // On Android the extension overlay can stay above the newly selected tab.
    window.close();
  } catch {
    statusLine.textContent = t('Could not import settings.');
  }
};
backup.onchange = async () => {
  const file = backup.files[0];
  if (!file) return;
  backup.value = '';
  statusLine.textContent = '';
  try {
    const config = readBackup(JSON.parse(await file.text()));
    if (!await ask('Replace saved settings with this backup?', 'Replace settings')) return;
    await saveSettings(config);
    if (importTab) {
      importFile.hidden = true;
      statusLine.textContent = t('Settings imported. You can close this tab.');
    } else location.reload();
  } catch {
    statusLine.textContent = t('Could not import settings.');
  }
};
