const language = document.querySelector('#language');
const zh = {
  'Skip X History, Lists and Notifications':'跳过 X 浏览历史、列表和通知',
  'Filtering skipped on this page.':'此页面已跳过过滤。',
  'Cancel':'取消', 'Replace settings':'替换设置', 'Choose JSON file':'选择 JSON 文件',
  'Settings imported. You can close this tab.':'设置已导入，可以关闭此标签页。',
  'Could not clear history. Reopen to retry.':'无法清空记录，请重新打开后重试。',
  'Posts and replies matching rules or keywords':'匹配规则或关键词的推文和回复',
  'History paused. Copy and clear saved matches to resume.':'历史记录已暂停。请先复制并清空已保存的匹配记录以恢复保存。',
  'Copy summary':'复制摘要',
  'Saved matches':'已保存的匹配记录',
  'Latest match per post on this device. Copy includes URLs, times and reasons.':'本机仅保留每条推文最近一次的匹配记录。复制内容包括链接、时间和原因。',
  'Copy history':'复制记录', 'Clear history':'清空记录', 'Filters':'过滤设置',
  'Hide on X':'在 X 上隐藏',
  'Grok mentions, @grok requests and tools':'提及 Grok 的内容、@grok 请求和相关工具',
  'Subscribe to Premium prompts':'订阅 Premium 的提示',
  'These hide matching posts, replies and page elements.':'隐藏匹配的推文、回复和页面元素。',
  'Keywords and @authors':'关键词和 @作者', 'Use @name to hide posts by that author. Words match post text.':'输入 @用户名 隐藏该作者的推文。关键词匹配推文正文。',
  'Exceptions':'例外列表', 'Exception':'例外', 'Listed author':'作者在过滤列表中',
  'Always show posts matching these words or @authors, including quotes. Exceptions win.':'推文或引用内容匹配以下关键词或 @作者 时始终显示。例外优先。',
  'Export settings':'导出设置', 'Import settings':'导入设置',
  'Replace saved settings with this backup?':'用此备份替换已保存的设置吗？',
  'Could not import settings.':'无法导入设置。', 'Could not export settings.':'无法导出设置。',
  'One per line or separated by commas':'每行一个，或用逗号分隔',
  'Each rule requires all checked conditions. Empty rules are ignored.':'每条规则需满足所有勾选的条件。空规则将被忽略。',
  '+ Add rule':'+ 添加规则', 'Reset defaults':'恢复默认设置', 'Save':'保存',
  'Checking this tab…':'正在检查当前标签页…', 'Open quoted post':'查看被引用的推文',
  'No posts loaded yet. Open a timeline or thread and check again.':'尚未加载推文。请打开时间线或回复串后重试。',
  'Copied':'已复制', 'Press ⌘C':'请按 ⌘C', 'Post':'推文',
  'No text preview available':'暂无文字预览', 'Post URL unavailable':'无法获取推文链接',
  'Open on X':'在 X 上查看', 'Rule':'规则', 'Remove':'移除',
  'Could not save matches. Copy history and free local storage.':'无法保存匹配记录。请复制记录并释放本地存储空间。',
  'Open X and refresh the tab, then try again.':'请打开 X 并刷新页面后重试。',
  'Rules saved':'规则已保存', 'All filters off':'已关闭所有过滤条件',
  'Could not save filters. Try again.':'无法保存过滤设置，请重试。',
  'No saved matches yet.':'尚无匹配记录。', 'Show more':'显示更多',
  'Delete all saved matches from this device?':'确定要删除此设备上的所有匹配记录吗？',
  'Blue tag':'蓝标', 'No blue tag':'无蓝标', 'Unknown badge':'认证状态未知',
  'I don’t follow':'我未关注', 'You follow this author':'已关注该作者', 'Unknown follow status':'关注状态未知',
  'Language not marked Chinese':'未标记为中文', 'Unknown language':'语言未知',
  'Ad':'广告', 'No ad detected':'未检测到广告', 'Unknown ad status':'广告状态未知',
  'Promoted post':'推广推文', 'Ad placement (unconfirmed)':'广告位（未确认）',
  'Ad label':'广告标签', 'Keyword':'关键词', 'No keyword matched':'未匹配关键词',
  'Filters off':'过滤已关闭', 'Grok mention':'提及 Grok', 'Subscribe to Premium':'订阅 Premium',
  'Opened post':'当前打开的推文', 'Hidden':'已隐藏', 'Quoted post':'被引用的推文', 'Chinese posts':'中文推',
  'Could not save language.':'无法保存语言设置。'
};
function t(key) {
  if (key === '中文推') key = 'Chinese posts';
  return language.value === 'zh' ? zh[key] ?? key : key;
}

// Translate only generated reason fragments. Keep user-entered terms intact.
function reasonText(label) {
  return label.split(/(Keyword “[^”]*”| · | \/ | \+ )/u).map(part => {
    if (part.startsWith('Keyword “')) return t('Keyword') + part.slice(7);
    if (/^Rule \d+$/.test(part)) return t('Rule') + part.slice(4);
    return t(part);
  }).join('');
}

const fixedText = [];
for (const el of document.querySelectorAll('header button, .master strong, #history summary, #history p, #history button, #menu summary, form strong, form label, form p, form button, main')) {
  for (const node of el.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && node.data.trim()) fixedText.push([node,node.data]);
  }
}
function localizeUI() {
  document.documentElement.lang = language.value === 'zh' ? 'zh-CN' : 'en';
  for (const [node,key] of fixedText) node.data = t(key);
  document.querySelector('#exceptions').placeholder = document.querySelector('#words').placeholder = t('One per line or separated by commas');
}
