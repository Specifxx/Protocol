/* =========================================================
   PROTOCOL — full library page
   ========================================================= */
(function () {
  'use strict';
  const P = window.Protocol;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  let LIBRARY = [];

  function render() {
    const grid = $('#libGrid');
    grid.innerHTML = '';
    LIBRARY.forEach((p, i) => {
      const card = P.el(
        '<div class="lib-card reveal d' + ((i % 3) + 1) + '">' +
          '<div class="lib-top"><h3>' + P.esc(p.name) + '</h3><span class="goal-tag goal-' + p.goal + '">' + p.tag + '</span></div>' +
          '<div class="lib-supps">' + p.supps.map((s) => '<div class="lib-supp"><span class="b">' + s.icon + '</span>' + P.esc(s.name) + '</div>').join('') + '</div>' +
          '<p class="lib-desc">' + P.esc(p.desc) + '</p>' +
          '<div class="lib-foot"><div class="lib-cost">~<b>$' + p.monthly + '</b>/mo</div>' +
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
      P.toast(proto.name + ' added', data.added > 0 ? data.added + ' supplements added to your protocol' : 'All items already in your protocol', '🧬');
      // refresh owned state
      const lib = await P.api('/api/library');
      LIBRARY = lib.library;
      render();
    } catch (e) { P.toast('Could not add', e.message, '⚠', true); }
  }

  async function load() {
    try {
      const data = await P.api('/api/library');
      LIBRARY = data.library;
    } catch (e) {
      $('#libGrid').innerHTML = '<div class="db-empty">Could not load the library. Please refresh.</div>';
      return;
    }
    render();
  }

  P.onReady(load);
})();
