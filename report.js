const main = document.querySelector('main');
const button = document.querySelector('button');
function add(parent, tag, text = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  parent.append(el);
  return el;
}

function quoteLink(parent, url) {
  const link = add(parent, 'a', 'Open quoted post');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  add(parent, 'br');
}

function render(posts) {
  button.hidden = true;
  button.textContent = 'Copy summary';
  if (!posts.length) {
    main.textContent = 'No posts loaded yet. Open a timeline or thread and check again.';
    return;
  }
  main.replaceChildren();
  const totals = new Map();
  const matched = [], visible = [];
  for (const post of posts) {
    const {label} = post;
    const safe = label.replace(/Keyword “[\s\S]*/u, 'Keyword');
    totals.set(safe, (totals.get(safe) ?? 0) + 1);
    (post.reason?.startsWith('match-') ? matched : visible).push(post);
  }
  const heading = add(main, 'h1', matched.length + ' matched of ' + posts.length + ' loaded');
  const hidden = matched.filter(p => p.hidden).length;
  const matches = matched.length - hidden;
  add(main, 'p', hidden + ' hidden · ' + matches + ' preview only');
  const summary = ['blue-killer', heading.textContent, ...Array.from(totals, ([k,v]) => k + ': ' + v)].join('\n');
  button.hidden = false;
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      button.textContent = 'Copied';
    } catch {
      const field = add(main, 'textarea');
      field.value = summary;
      field.select();
      button.textContent = 'Press ⌘C';
    }
  };
  function row(parent, post) {
    const item = add(parent, 'article');
    const line = add(item, 'section');
    add(line, 'strong', post.handle || 'Post ' + (posts.indexOf(post) + 1));
    add(line, 'small', post.label);
    add(item, 'p', post.text || 'No text preview available');
    if (post.quoteUrl) quoteLink(item, post.quoteUrl);
    if (!post.id) add(item, 'p', 'Post URL unavailable');
    if (post.id) {
      const link = add(item, 'a', 'Open on X');
      link.href = 'https://x.com/i/status/' + post.id;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
  }
  matched.forEach(post => row(main, post));
  if (visible.length) {
    const details = add(main, 'details');
    add(details, 'summary', 'Why ' + visible.length + ' didn’t match');
    visible.forEach(post => row(details, post));
  }
}

const form = document.querySelector('form');
const list = document.querySelector('#groups');
const statusLine = document.querySelector('[role=status]');
function renumber() {
  Array.from(list.children).forEach((row, i) => {
    const title = 'Rule ' + (i + 1);
    row.querySelector('strong').textContent = title;
    row.setAttribute('aria-label', title);
  });
}
function addRule(group) {
  const row = add(list, 'fieldset');
  const bar = add(row, 'section');
  add(bar, 'strong');
  const remove = add(bar, 'button', 'Remove');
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
    label.append(names[0]);
  }
  renumber();
}
function edit(groups) {
  list.replaceChildren();
  groups.forEach(addRule);
}
document.querySelector('#new').onclick = () => addRule({keys:[]});
const grok = document.querySelector('#grok');
const premium = document.querySelector('#premium');
const words = document.querySelector('#words');
document.querySelector('#reset').onclick = () => {
  grok.checked = premium.checked = true;
  words.value = '';
  edit(defaults);
};

let tab;
async function refresh(config) {
  try {
    const {posts, saveError} = await chrome.tabs.sendMessage(tab.id, {type:'snapshot', config});
    render(posts);
    if (saveError) statusLine.textContent = 'Could not save matches. Copy history and free local storage.';
  } catch {
    button.hidden = true;
    main.textContent = 'Open X and refresh the tab, then try again.';
  }
}
form.onsubmit = async event => {
  event.preventDefault();
  const groups = Array.from(list.children, row => ({
    keys: Array.from(row.querySelectorAll(':checked[type=checkbox]'), box => box.value)
  }));
  try {
    const keywords = [...new Set(words.value.split(/[,，\n]/).map(s => s.trim()).filter(Boolean))];
    const config = {groups, keywords, grok:grok.checked, premium:premium.checked};
    await chrome.storage.local.set(config);
    document.querySelector('#menu').open = false;
    statusLine.textContent = config.grok || config.premium || keywords.length || groups.some(g => g.keys.length) ? 'Rules saved' : 'All filters off';
    await refresh(config);
  } catch {
    statusLine.textContent = 'Could not save filters. Try again.';
  }
};
(async () => {
  [tab] = await chrome.tabs.query({active:true, currentWindow:true});
  const config = settings(await chrome.storage.local.get(preferenceKeys));
  grok.checked = config.grok;
  premium.checked = config.premium;
  words.value = config.keywords.join('\n');
  edit(config.groups);
  await refresh(config);
})();

const historyPanel = document.querySelector('#history');
const records = document.querySelector('#records');
const copy = document.querySelector('#copy');
const clear = document.querySelector('#clear');
async function showHistory() {
  const saved = await chrome.storage.local.get(null);
  const keys = Object.keys(saved).filter(k => k.startsWith('match:'))
    .sort((a,b) => saved[b].time - saved[a].time);
  records.replaceChildren();
  copy.disabled = clear.disabled = !keys.length;
  copy.textContent = 'Copy history';
  if (!keys.length) add(records, 'p', 'No saved matches yet.');
  let offset = 0;
  function more() {
    for (const key of keys.slice(offset, offset + 40)) {
      const {time,url,label,quoteUrl} = saved[key];
      const row = add(records, 'article');
      add(row, 'small', new Date(time).toLocaleString());
      add(row, 'p', label);
      if (quoteUrl) quoteLink(row, quoteUrl);
      const link = add(row, 'a', url);
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    offset += 40;
    if (offset < keys.length) {
      const next = add(records, 'button', 'Show more');
      next.onclick = () => { next.remove(); more(); };
    }
  }
  more();
  copy.onclick = async () => {
    const data = keys.map(key => {
      const {time,url,label,quoteUrl} = saved[key];
      return [new Date(time).toISOString(),url,label,quoteUrl ?? ""].join('\t');
    }).join('\n');
    try {
      await navigator.clipboard.writeText(data);
      copy.textContent = 'Copied';
    } catch {
      const field = add(records, 'textarea');
      field.value = data;
      field.select();
    }
  };
  clear.onclick = async () => {
    if (!confirm('Delete all saved matches from this device?')) return;
    await chrome.storage.local.remove(keys);
    await showHistory();
  };
}
historyPanel.ontoggle = () => { if (historyPanel.open) showHistory(); };

async function showTotal() {
  const keys = await chrome.storage.local.getKeys();
  historyPanel.querySelector('summary').textContent = 'Saved matches · ' + keys.filter(k => k.startsWith('match:')).length;
}
chrome.storage.onChanged.addListener(showTotal);
showTotal();
