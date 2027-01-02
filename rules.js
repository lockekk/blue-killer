const conditions = {
  blue: ['Blue tag', 'No blue tag', 'Unknown badge'],
  unfollowed: ['I don’t follow', 'You follow this author', 'Unknown follow status'],
  chinese: ['中文推', 'Language not marked Chinese', 'Unknown language'],
  ad: ['Ad', 'No ad detected', 'Unknown ad status']
};
const defaults = [
  {keys:['blue','unfollowed']},
  {keys:['ad']}
];

// Preserve former "any" groups as independent rules.
function settings(saved) {
  const groups = (saved.groups ?? defaults).flatMap(group =>
    group.mode === 'any' ? group.keys.map(key => ({keys:[key]})) : [{keys:group.keys}]);
  return {groups, hideDirect:saved.hideDirect ?? true, exceptions:saved.exceptions ?? [], grok:saved.grok ?? true, premium:saved.premium ?? true, keywords:saved.keywords ?? [],
    skipHistoryLists:saved.skipHistoryLists ?? true};
}

function matchesEntry(entry, handle, text) {
  if (!entry) return false;
  const value = entry.toLowerCase();
  return value.startsWith('@') ? value === handle?.toLowerCase() : text.toLowerCase().includes(value);
}

function evaluateRules(groups, facts, keywords = [], text = '') {
  const reasons = [];
  const misses = new Set();
  let ad = false;
  for (const [index, {keys}] of groups.entries()) {
    if (!keys.length) continue;
    if (keys.every(key => facts[key] === true)) {
      const source = new Map([['promotion','Promoted post'],['placement','Ad placement (unconfirmed)'],['label','Ad label']]);
      const names = keys.map(key => key === 'ad' ? source.get(facts.source) || 'Ad' : conditions[key][0]);
      reasons.push('Rule ' + (index + 1) + ' · ' + names.join(' + '));
      ad ||= keys.includes('ad');
    } else {
      for (const key of keys) if (facts[key] !== true) misses.add(key);
    }
  }

  for (const word of keywords) {
    if (!word.startsWith('@') && matchesEntry(word, null, text)) reasons.push('Keyword “' + word + '”');
  }
  if (reasons.length) return {reason: ad ? 'match-ad' : 'match-rule', label: reasons.join(' / ')};
  const missing = [...misses].filter(key => facts[key] == null);
  const reason = missing.includes('unfollowed') ? 'keep-follow-unknown' :
    missing.length ? 'keep-data-unknown' : 'keep-unmatched';
  const notes = [...misses].map(key => conditions[key][facts[key] == null ? 2 : 1]);
  if (keywords.length) notes.push('No keyword matched');
  return {reason, label: notes.join(' · ') || 'Filters off'};
}

const preferenceKeys = ['groups', 'keywords', 'exceptions', 'hideDirect', 'grok', 'premium', 'skipHistoryLists'];
function pageMatch(config, text) {
  // Keep ordinary uses of the English verb, including "I grok this".
  const mentions = text.replace(/\b(?:I|we|you|they|can|cannot|can't|to|don't|didn't)\s+grok\b/gi, phrase =>
    phrase.endsWith('grok') ? '' : phrase);
  if (config.grok && /(?:^|[^a-z0-9_])(?:super)?grok(?:\d+)?(?![a-z0-9_])/i.test(mentions)) return 'Grok mention';
  if (config.premium && /(?:subscribe|upgrade|sign up)\s+(?:to|for)\s+(?:x\s+)?premium|(?:订阅|訂閱|升级至|升級至)\s*(?:X\s*)?Premium/i.test(text)) return 'Subscribe to Premium';
}
