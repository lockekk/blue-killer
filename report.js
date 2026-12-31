const main = document.querySelector('main');
const button = document.querySelector('button');
const labels = new Map([
  ['hide-ad', 'Ad'],
  ['hide-blue-zh-unfollowed', 'Chinese · blue check · not followed'],
  ['keep-followed', 'You follow this author'],
  ['keep-other-language', 'Language not marked Chinese'],
  ['keep-no-blue', 'No blue check'],
  ['keep-organization', 'Organization'],
  ['keep-no-data', 'No matching post data'],
  ['keep-blue-unknown', 'Unknown badge'],
  ['keep-follow-unknown', 'Unknown follow status'],
  ['keep-language-unknown', 'Unknown language']
]);
function add(parent, tag, text = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  parent.append(el);
  return el;
}

function render(posts) {
  if (!posts.length) {
    main.textContent = 'No posts loaded yet. Open a timeline or thread and check again.';
    return;
  }
  main.replaceChildren();
  const totals = new Map();
  const hidden = [], visible = [];
  for (const post of posts) {
    let label = labels.get(post.reason) ?? 'Awaiting check';
    if (post.reason === 'hide-ad') {
      const source = new Map([['promotion','Promoted post'],['placement','Ad placement'],['label','Ad label']]);
      label = source.get(post.ad) ?? 'Ad';
    }
    post.label = label;
    totals.set(label, (totals.get(label) ?? 0) + 1);
    (post.reason?.startsWith('hide-') ? hidden : visible).push(post);
  }
  const heading = add(main, 'h1', hidden.length + ' hidden of ' + posts.length + ' loaded');
  const ads = hidden.filter(p => p.reason === 'hide-ad').length;
  const matches = hidden.length - ads;
  add(main, 'p', ads + (ads === 1 ? ' ad' : ' ads') + ' · ' + matches + (matches === 1 ? ' blue-check match' : ' blue-check matches'));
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

(async () => {
  const [tab] = await chrome.tabs.query({active:true, currentWindow:true});
  render(await chrome.tabs.sendMessage(tab.id, 'snapshot'));
})().catch(() => { main.textContent = 'Open X and refresh the tab, then try again.'; });
