export const INTEREST_IDS = ['tech', 'music', 'movies', 'gaming', 'books', 'campus', 'career', 'food', 'sports'];
export const MAX_INTERESTS = 6;

export function collectOptions({ selected = [], dept = '', deptPref = 'any', allowedDepts = [] } = {}) {
  const interests = [...new Set(selected)].filter(id => INTEREST_IDS.includes(id)).slice(0, MAX_INTERESTS);
  const d = allowedDepts.includes(dept) ? dept : '';
  const pref = d && ['same', 'different'].includes(deptPref) ? deptPref : 'any';
  return { interests, dept: d, deptPref: pref };
}
