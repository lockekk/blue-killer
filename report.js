const main = document.querySelector('main');
const button = document.querySelector('button');
function add(parent, tag, text = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  parent.append(el);
  return el;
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
  const hidden = [], visible = [];
  for (const post of posts) {
    const {label} = post;
    totals.set(label, (totals.get(label) ?? 0) + 1);
    (post.reason?.startsWith('hide-') ? hidden : visible).push(post);
  }
  const heading = add(main, 'h1', hidden.length + ' hidden of ' + posts.length + ' loaded');
  const ads = hidden.filter(p => p.reason === 'hide-ad').length;
  const matches = hidden.length - ads;
  add(main, 'p', ads + (ads === 1 ? ' ad' : ' ads') + ' · ' + matches + (matches === 1 ? ' other match' : ' other matches'));
  const summary = ['Quiet X Feed', heading.textContent, ...Array.from(totals, ([k,v]) => k + ': ' + v)].join('\n');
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
    if (post.id) {
      const link = add(item, 'a', 'Open on X');
      link.href = 'https://x.com/i/status/' + post.id;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
  }
  hidden.forEach(post => row(main, post));
  if (visible.length) {
    const details = add(main, 'details');
    add(details, 'summary', 'Why ' + visible.length + ' stayed visible');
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
    row.querySelector('select').setAttribute('aria-label', title + ' logic');
  });
}
function addRule(group) {
  const row = add(list, 'fieldset');
  const bar = add(row, 'section');
  add(bar, 'strong');
  const select = add(bar, 'select');
  add(select, 'option', 'All · AND').value = 'all';
  add(select, 'option', 'Any · OR').value = 'any';
  select.value = group.mode;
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
document.querySelector('#new').onclick = () => addRule({mode:'all',keys:[]});
document.querySelector('#reset').onclick = () => edit(defaults);

let tab;
async function refresh(groups) {
  try {
    render(await chrome.tabs.sendMessage(tab.id, {type:'snapshot', groups}));
  } catch {
    button.hidden = true;
    main.textContent = 'Open X and refresh the tab, then try again.';
  }
}
form.onsubmit = async event => {
  event.preventDefault();
  const groups = Array.from(list.children, row => ({
    mode: row.querySelector('select').value,
    keys: Array.from(row.querySelectorAll(':checked[type=checkbox]'), box => box.value)
  }));
  try {
    await chrome.storage.local.set({groups});
    document.querySelector('#menu').open = false;
    statusLine.textContent = groups.some(g => g.keys.length) ? 'Filters applied' : 'All filters off';
    await refresh(groups);
  } catch {
    statusLine.textContent = 'Could not save filters. Try again.';
  }
};
(async () => {
  [tab] = await chrome.tabs.query({active:true, currentWindow:true});
  const {groups = defaults} = await chrome.storage.local.get('groups');
  edit(groups);
  await refresh(groups);
})();
