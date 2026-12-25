import { t, onLangChange } from './i18n.mjs';
import { $ } from './ui.mjs';
import { collectOptions, MAX_INTERESTS } from './options.mjs';

const INTERESTS = [
  { id: 'tech', emoji: '💻', key: 'i_tech' }, { id: 'music', emoji: '🎧', key: 'i_music' }, { id: 'movies', emoji: '🎬', key: 'i_movies' },
  { id: 'gaming', emoji: '🎮', key: 'i_gaming' }, { id: 'books', emoji: '📚', key: 'i_books' }, { id: 'campus', emoji: '🏫', key: 'i_campus' },
  { id: 'career', emoji: '🚀', key: 'i_career' }, { id: 'food', emoji: '🍜', key: 'i_food' }, { id: 'sports', emoji: '⚽', key: 'i_sports' }
];

export function initLanding({ onStart, departments = [] }) {
  const selected = new Set(), grid = $('#interestGrid'), badge = $('#interestCount'), toggle = $('#interestsToggle'), panel = $('#interestsPanel');
  const deptSel = $('#deptSel'), prefSel = $('#deptPref');

  function renderChips() {
    grid.replaceChildren(...INTERESTS.map(i => {
      const b = document.createElement('button'), label = document.createElement('span');
      b.type = 'button'; b.className = 'chip'; b.dataset.id = i.id; b.setAttribute('aria-pressed', String(selected.has(i.id)));
      b.append(Object.assign(document.createElement('span'), { textContent: i.emoji, ariaHidden: 'true' }), label);
      label.textContent = t(i.key); return b;
    }));
  }
  function renderDept() {
    if (!departments.length) return;
    const d = deptSel.value, p = prefSel.value;
    deptSel.replaceChildren(new Option(t('dept_none'), ''), ...departments.map(x => new Option(x, x)));
    prefSel.replaceChildren(new Option(t('pref_any'), 'any'), new Option(t('pref_same'), 'same'), new Option(t('pref_diff'), 'different'));
    deptSel.value = d; prefSel.value = p || 'any';
    $('#deptRow').hidden = false;
  }
  function refreshBadge() { badge.textContent = String(selected.size); badge.hidden = selected.size === 0; }

  grid.addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    const id = b.dataset.id;
    if (selected.has(id)) selected.delete(id); else if (selected.size < MAX_INTERESTS) selected.add(id); else return;
    b.setAttribute('aria-pressed', String(selected.has(id))); refreshBadge();
  });
  toggle.addEventListener('click', () => {
    const open = panel.hidden; panel.hidden = !open; toggle.setAttribute('aria-expanded', String(open));
  });
  $('#startBtn').addEventListener('click', () => onStart(getOptions()));
  onLangChange(() => { renderChips(); renderDept(); });
  renderChips(); renderDept(); refreshBadge();

  function getOptions() { return collectOptions({ selected: [...selected], dept: deptSel.value, deptPref: prefSel.value, allowedDepts: departments }); }
  return { getOptions };
}
