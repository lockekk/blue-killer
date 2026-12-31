const conditions = {
  blue: ['Blue check', 'No blue check', 'Unknown badge'],
  unfollowed: ['I don’t follow', 'You follow this author', 'Unknown follow status'],
  chinese: ['Chinese', 'Language not marked Chinese', 'Unknown language'],
  ad: ['Ad', 'No ad detected', 'Unknown ad status']
};
const defaults = [
  {mode:'all', keys:['blue','unfollowed','chinese']},
  {mode:'all', keys:['ad']}
];

function evaluateRules(groups, facts) {
  let match;
  const misses = new Set();
  for (const [index, group] of groups.entries()) {
    if (!group.keys.length) continue;
    const hits = group.keys.filter(key => facts[key] === true);
    if (group.mode === 'any' ? hits.length : hits.length === group.keys.length) {
      const names = hits.map(key => key === 'ad' ?
        ({promotion:'Promoted post', placement:'Ad placement', label:'Ad label'}[facts.source] || 'Ad') :
        conditions[key][0]);
      const result = {reason: hits.includes('ad') ? 'hide-ad' : 'hide-rule',
        label: 'Rule ' + (index + 1) + ' · ' + names.join(' + ')};
      if (hits.includes('ad')) return result;
      match ??= result;
    }
    for (const key of group.keys) {
      if (facts[key] !== true) misses.add(key);
    }
  }
  if (match) return match;
  const missing = [...misses].filter(key => facts[key] == null);
  const reason = missing.includes('unfollowed') ? 'keep-follow-unknown' :
    missing.length ? 'keep-data-unknown' : 'keep-unmatched';
  return {reason, label: [...misses].map(key => conditions[key][facts[key] == null ? 2 : 1]).join(' · ') || 'Filters off'};
}
