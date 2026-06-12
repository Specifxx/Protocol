/* =========================================================
   PROTOCOL — full supplement repository page
   ========================================================= */
(function () {
  'use strict';
  const P = window.Protocol;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  let CATALOGUE = [];
  let CATEGORIES = [];
  let ownedSet = new Set();
  let activeCat = 'All', searchTerm = '';

  function renderFilters() {
    const wrap = $('#dbFilters');
    wrap.innerHTML = '';
    ['All'].concat(CATEGORIES).forEach((c) => {
      const b = P.el('<button class="chip' + (c === activeCat ? ' active' : '') + '">' + c + '</button>');
      b.addEventListener('click', () => { activeCat = c; renderFilters(); render(); });
      wrap.appendChild(b);
    });
  }

  function render() {
    const grid = $('#dbGrid');
    const term = searchTerm.trim().toLowerCase();
    const results = CATALOGUE.filter((s) => {
      const matchCat = activeCat === 'All' || s.category === activeCat;
      const matchTerm = !term || (s.name + ' ' + s.brand + ' ' + s.category).toLowerCase().includes(term);
      return matchCat && matchTerm;
    });
    $('#resultCount').textContent = results.length + ' supplement' + (results.length === 1 ? '' : 's') +
      (activeCat !== 'All' ? ' in ' + activeCat : '') + ' · prices compared across 6 retailers';
    grid.innerHTML = '';
    if (results.length === 0) { grid.innerHTML = '<div class="db-empty">No supplements match "<b>' + P.esc(searchTerm) + '</b>". Try another search.</div>'; return; }
    results.forEach((s) => {
      const owned = ownedSet.has(s.id);
      const card = P.el(
        '<div class="db-card">' +
          '<div class="db-card-top"><div class="db-ico">' + s.icon + '</div><div><h4>' + P.esc(s.name) + '</h4><div class="db-brand">' + P.esc(s.brand) + '</div></div></div>' +
          '<div class="db-meta"><span>' + s.category + '</span><span>' + P.esc(s.serving) + '</span><span>' + s.servings + ' servings</span></div>' +
          '<div class="db-price-row">' +
            '<div class="db-price"><div class="from">from</div><div class="amt">' + P.fmt(s.cheapest.price) + '</div><div class="ret">' + P.esc(s.cheapest.name) + ' · ' + P.fmt(s.perServe) + '/serve</div></div>' +
            '<button class="db-add' + (owned ? ' in-protocol' : '') + '" data-add="' + s.id + '">' + (owned ? '✓ In protocol' : 'Add to protocol +') + '</button>' +
          '</div>' +
        '</div>'
      );
      grid.appendChild(card);
    });
    $$('[data-add]', grid).forEach((b) => b.addEventListener('click', () => add(b.dataset.add)));
  }

  async function add(id) {
    if (!P.user) { window.location.href = '/signup'; return; }
    const supp = CATALOGUE.find((s) => s.id === id);
    if (ownedSet.has(id)) {
      try { await P.api('/api/protocol/' + encodeURIComponent(id), { method: 'DELETE' }); ownedSet.delete(id); render(); P.toast('Removed', supp.name + ' removed from your protocol', '–'); } catch (e) { P.toast('Error', e.message, '⚠', true); }
      return;
    }
    try {
      await P.api('/api/protocol/add', { method: 'POST', body: { suppId: id } });
      ownedSet.add(id);
      render();
      P.toast('Added to your protocol', supp.name + ' is now tracking automatically', '➕');
    } catch (e) { P.toast('Could not add', e.message, '⚠', true); }
  }

  async function load() {
    try {
      const [sup, boot] = await Promise.all([P.api('/api/supplements'), P.api('/api/bootstrap')]);
      CATALOGUE = sup.items;
      CATEGORIES = boot.categories;
      ownedSet = new Set(CATALOGUE.filter((s) => s.inProtocol).map((s) => s.id));
    } catch (e) {
      $('#dbGrid').innerHTML = '<div class="db-empty">Could not load the catalogue. Please refresh.</div>';
      return;
    }
    renderFilters();
    render();
    $('#dbSearch').addEventListener('input', (e) => { searchTerm = e.target.value; render(); });
  }

  P.onReady(load);
})();
