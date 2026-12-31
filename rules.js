const conditions = {
  blue: ['Blue check', 'No blue check', 'Unknown badge'],
  unfollowed: ['I don’t follow', 'You follow this author', 'Unknown follow status'],
  chinese: ['Chinese', 'Language not marked Chinese', 'Unknown language'],
  ad: ['Ad', 'No ad detected', 'Unknown ad status']
};
const defaults = [
  {keys:['blue','unfollowed','chinese']},
  {keys:['ad']}
];

// Preserve former "any" groups as independent rules.
function settings(saved) {
  const groups = (saved.groups ?? defaults).flatMap(group =>
    group.mode === 'any' ? group.keys.map(key => ({keys:[key]})) : [{keys:group.keys}]);
  return {groups, keywords:saved.keywords ?? []};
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
  const content = text.toLowerCase();
  for (const word of keywords) {
    if (word && content.includes(word.toLowerCase())) reasons.push('Keyword “' + word + '”');
  }
  if (reasons.length) return {reason: ad ? 'match-ad' : 'match-rule', label: reasons.join(' / ')};
  const missing = [...misses].filter(key => facts[key] == null);
  const reason = missing.includes('unfollowed') ? 'keep-follow-unknown' :
    missing.length ? 'keep-data-unknown' : 'keep-unmatched';
  const notes = [...misses].map(key => conditions[key][facts[key] == null ? 2 : 1]);
  if (keywords.length) notes.push('No keyword matched');
  return {reason, label: notes.join(' · ') || 'Filters off'};
}
