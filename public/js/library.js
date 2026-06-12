/* =========================================================
   PROTOCOL — library page: goal-based templates + expert stacks
   ========================================================= */
(function () {
  'use strict';
  const P = window.Protocol;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  let LIBRARY = [];
  let GOALS = [];
  let activeGoal = 'all';

  const FREQ_SHORT = { daily: '', training: 'training days', '3x': '3×/wk' };

  function initials(name) {
    const parts = name.replace('Dr. ', '').trim().split(/\s+/);
    return ((parts[0][0] || '') + (parts[1] ? parts[1][0] : '')).toUpperCase();
  }

  function renderFilters() {
    const wrap = $('#goalFilters');
    wrap.innerHTML = '';
    const usedGoals = new Set(LIBRARY.map((l) => l.goalKey).filter(Boolean));
    const chips = [{ key: 'all', label: 'All goals', icon: '✦' }]
      .concat(GOALS.filter((g) => usedGoals.has(g.key)));
    chips.forEach((g) => {
      const b = P.el('<button class="chip' + (g.key === activeGoal ? ' active' : '') + '">' + g.icon + ' ' + g.label + '</button>');
      b.addEventListener('click', () => { activeGoal = g.key; renderFilters(); render(); });
      wrap.appendChild(b);
    });
  }

  function render() {
    const grid = $('#libGrid');
    grid.innerHTML = '';
    const list = LIBRARY.filter((p) => activeGoal === 'all' || p.goalKey === activeGoal);
    if (!list.length) { grid.innerHTML = '<div class="db-empty">No protocols for that goal yet.</div>'; return; }
    list.forEach((p, i) => {
      const suppRows = p.supps.map((s) => {
        const freqNote = FREQ_SHORT[s.frequency] ? '<span class="ls-freq">' + FREQ_SHORT[s.frequency] + '</span>' : '';
        return '<div class="lib-supp"><span class="b">' + s.icon + '</span>' + P.esc(s.name) + freqNote + '</div>';
      }).join('');
      const author = p.author
        ? '<div class="lib-author"><span class="la-avatar">' + initials(p.author) + '</span>by <b>' + P.esc(p.author) + '</b> · Protocol Coach</div>'
        : '<div class="lib-author"><span class="la-avatar">P</span>by <b>Protocol</b> team</div>';
      const range = p.costRange.min === p.costRange.max
        ? '<b>$' + p.costRange.min + '</b>/mo'
        : '<b>$' + p.costRange.min + '–$' + p.costRange.max + '</b><small>per month, depending on store</small>';
      const card = P.el(
        '<div class="lib-card reveal d' + ((i % 3) + 1) + '">' +
          '<div class="type-badge">' + (p.type === 'template' ? 'Template' : 'Expert stack') + '</div>' +
          '<div class="lib-top"><h3>' + P.esc(p.name) + '</h3><span class="goal-tag goal-' + p.goal + '">' + p.tag + '</span></div>' +
          author +
          '<div class="lib-supps">' + suppRows + '</div>' +
          '<p class="lib-desc">' + P.esc(p.desc) + '</p>' +
          '<div class="lib-foot"><div class="lib-range">' + range + '</div>' +
            '<button class="lib-add' + (p.owned ? ' owned' : '') + '" data-stack="' + p.id + '">' + (p.owned ? '✓ In your protocol' : 'Add to my protocol →') + '</button>' +
          '</div>' +
        '</div>'
      );
      grid.appendChild(card);
    });
    P.initReveal(grid);
    $$('[data-stack]', grid).forEach((b) => b.addEventListener('click', () => addStack(b.dataset.stack)));
  }

  async function addStack(id) {
    if (!P.user) { window.location.href = '/signup'; return; }
    const proto = LIBRARY.find((l) => l.id === id);
    try {
      const data = await P.api('/api/protocol/add-stack', { method: 'POST', body: { libraryId: id } });
      P.toast(proto.name + ' added', data.added > 0 ? data.added + ' supplements added with their schedules' : 'All items already in your protocol', '🧬');
      const lib = await P.api('/api/library');
      LIBRARY = lib.library;
      render();
    } catch (e) { P.toast('Could not add', e.message, '⚠', true); }
  }

  async function load() {
    try {
      const data = await P.api('/api/library');
      LIBRARY = data.library;
      GOALS = data.goals || [];
    } catch (e) {
      $('#libGrid').innerHTML = '<div class="db-empty">Could not load the library. Please refresh.</div>';
      return;
    }
    renderFilters();
    render();
  }

  P.onReady(load);
})();
