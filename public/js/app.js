/* =========================================================
   PROTOCOL — dashboard (server-persisted tracker)
   ========================================================= */
(function () {
  'use strict';
  const P = window.Protocol;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  let CATALOGUE = [];                 // full catalogue with price arrays
  let PROTOCOL = { items: [], count: 0, lowCount: 0, monthlySpend: 0 };
  let CATEGORIES = [];
  const catById = (id) => CATALOGUE.find((c) => c.id === id);
  const doseTargets = {};
  let activeCat = 'All', searchTerm = '';

  const cssStatus = (s) => (s === 'critical' ? 'crit' : (s === 'low' ? 'low' : 'ok'));

  /* ---------- tracker ---------- */
  function renderTracker() {
    const list = $('#protocolList');
    list.innerHTML = '';
    if (PROTOCOL.items.length === 0) {
      list.innerHTML = '<div class="tracker-empty"><div class="big">🧬</div><p>Your protocol is empty. Search below to add your first supplement.</p></div>';
    }
    PROTOCOL.items.forEach((it) => {
      const cls = cssStatus(it.status);
      const pctWidth = Math.max(4, Math.round(it.pct * 100));
      const row = P.el(
        '<div class="supp-row" data-id="' + it.suppId + '">' +
          '<div class="supp-ico">' + it.icon + '</div>' +
          '<div class="supp-main">' +
            '<div class="supp-name">' + P.esc(it.name) + ' <span class="supp-tag">' + it.category + '</span></div>' +
            '<div class="supp-dose">' + P.esc(it.serving) + ' · ' + P.esc(it.brand) + '</div>' +
            '<div class="supp-progress">' +
              '<div class="supp-bar"><i class="' + (cls === 'ok' ? '' : cls) + '" style="width:' + pctWidth + '%"></i></div>' +
              '<div class="supp-daysleft ' + cls + '">' + it.daysLeft + ' days left</div>' +
            '</div>' +
            '<div class="supp-next">⏱ Next dose in <b data-next>—</b></div>' +
          '</div>' +
          '<div class="supp-right">' +
            '<div class="supp-price">from <b>' + P.fmt(it.cheapest.price) + '</b></div>' +
            '<button class="supp-reorder" data-reorder="' + it.suppId + '">' + (it.daysLeft < 7 ? '⚠ Reorder' : 'Reorder') + ' ↻</button>' +
            '<button class="supp-remove" data-remove="' + it.suppId + '" title="Remove">×</button>' +
          '</div>' +
        '</div>'
      );
      list.appendChild(row);
    });
    $('#suppCount').textContent = PROTOCOL.count;
    $('#statActive').textContent = PROTOCOL.count;
    $('#statLow').textContent = PROTOCOL.lowCount;
    $('#statSpend').textContent = '$' + Math.round(PROTOCOL.monthlySpend);
    $$('[data-reorder]', list).forEach((b) => b.addEventListener('click', () => openReorder(b.dataset.reorder)));
    $$('[data-remove]', list).forEach((b) => b.addEventListener('click', () => removeItem(b.dataset.remove)));
    seedDoseTargets();
    tickCountdowns();
  }

  function seedDoseTargets() {
    const now = Date.now();
    PROTOCOL.items.forEach((it, i) => {
      if (!doseTargets[it.suppId]) doseTargets[it.suppId] = now + (2 + (i * 3.37 % 16) + Math.random() * 1.5) * 3600 * 1000;
    });
  }
  function tickCountdowns() {
    const now = Date.now();
    $$('#protocolList .supp-row').forEach((row) => {
      const id = row.dataset.id;
      let target = doseTargets[id];
      if (target == null || target <= now) { doseTargets[id] = now + 8 * 3600 * 1000; target = doseTargets[id]; }
      const diff = Math.max(0, target - now);
      const h = Math.floor(diff / 3600000), m = Math.floor((diff % 3600000) / 60000), sec = Math.floor((diff % 60000) / 1000);
      const el = $('[data-next]', row);
      if (el) el.textContent = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
    });
  }

  /* ---------- reorder ---------- */
  let pendingReorder = null;
  function openReorder(id) {
    const s = catById(id);
    if (!s) return;
    pendingReorder = id;
    $('#modalTitle').textContent = 'Reorder ' + s.name;
    $('#modalSub').textContent = "Live prices across Protocol's partner retailers — cheapest is selected automatically.";
    const listEl = $('#modalPriceList');
    listEl.innerHTML = '';
    s.prices.forEach((r, idx) => {
      const isBest = idx === 0;
      listEl.appendChild(P.el(
        '<div class="price-opt' + (isBest ? ' best' : '') + '">' +
          '<div class="ret-name"><span class="ret-mark">' + r.mark + '</span>' + P.esc(r.name) + (isBest ? '<span class="best-flag">Best price</span>' : '') + '</div>' +
          '<div class="ret-price">' + P.fmt(r.price) + '</div>' +
        '</div>'
      ));
    });
    $('#modalConfirm').textContent = 'Reorder from ' + s.cheapest.name + ' · ' + P.fmt(s.cheapest.price);
    $('#modalConfirm').disabled = false;
    $('#modalOverlay').classList.add('open');
  }
  function closeModal() { $('#modalOverlay').classList.remove('open'); pendingReorder = null; }
  async function confirmReorder() {
    if (!pendingReorder) return;
    const id = pendingReorder;
    const s = catById(id);
    const btn = $('#modalConfirm');
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
    try {
      const data = await P.api('/api/protocol/' + encodeURIComponent(id) + '/reorder', { method: 'POST', body: { retailerKey: s.cheapest.key } });
      PROTOCOL = data;
      delete doseTargets[id];
      closeModal();
      renderTracker();
      loadOrders();
      P.toast('Reorder placed', 'Supply topped up — ' + s.name + ' back to 100%', '↻');
    } catch (e) {
      P.toast('Reorder failed', e.message, '⚠', true);
      closeModal();
    }
  }

  /* ---------- add / remove ---------- */
  async function addItem(id) {
    try {
      const data = await P.api('/api/protocol/add', { method: 'POST', body: { suppId: id } });
      PROTOCOL = data;
      renderTracker();
      renderDB();
      P.toast(data.already ? 'Already in your protocol' : 'Added to your protocol',
        (catById(id) ? catById(id).name : 'Supplement') + (data.already ? ' is already tracking' : ' is now tracking automatically'),
        data.already ? 'ℹ' : '➕');
    } catch (e) { P.toast('Could not add', e.message, '⚠', true); }
  }
  async function removeItem(id) {
    const name = catById(id) ? catById(id).name : 'Supplement';
    try {
      const data = await P.api('/api/protocol/' + encodeURIComponent(id), { method: 'DELETE' });
      PROTOCOL = data;
      renderTracker();
      renderDB();
      P.toast('Removed from protocol', name + ' is no longer tracked', '–');
    } catch (e) { P.toast('Could not remove', e.message, '⚠', true); }
  }

  /* ---------- database (persisted adds) ---------- */
  function inProtocol(id) { return PROTOCOL.items.some((i) => i.suppId === id); }
  function renderFilters() {
    const wrap = $('#dbFilters');
    wrap.innerHTML = '';
    ['All'].concat(CATEGORIES).forEach((c) => {
      const b = P.el('<button class="chip' + (c === activeCat ? ' active' : '') + '">' + c + '</button>');
      b.addEventListener('click', () => { activeCat = c; renderFilters(); renderDB(); });
      wrap.appendChild(b);
    });
  }
  function renderDB() {
    const grid = $('#dbGrid');
    const term = searchTerm.trim().toLowerCase();
    const results = CATALOGUE.filter((s) => {
      const matchCat = activeCat === 'All' || s.category === activeCat;
      const matchTerm = !term || (s.name + ' ' + s.brand + ' ' + s.category).toLowerCase().includes(term);
      return matchCat && matchTerm;
    });
    grid.innerHTML = '';
    if (results.length === 0) { grid.innerHTML = '<div class="db-empty">No supplements match "<b>' + P.esc(searchTerm) + '</b>".</div>'; return; }
    results.forEach((s) => {
      const owned = inProtocol(s.id);
      const card = P.el(
        '<div class="db-card">' +
          '<div class="db-card-top"><div class="db-ico">' + s.icon + '</div><div><h4>' + P.esc(s.name) + '</h4><div class="db-brand">' + P.esc(s.brand) + '</div></div></div>' +
          '<div class="db-meta"><span>' + s.category + '</span><span>' + P.esc(s.serving) + '</span><span>' + s.servings + ' servings</span></div>' +
          '<div class="db-price-row">' +
            '<div class="db-price"><div class="from">from</div><div class="amt">' + P.fmt(s.cheapest.price) + '</div><div class="ret">' + P.esc(s.cheapest.name) + '</div></div>' +
            '<button class="db-add' + (owned ? ' in-protocol' : '') + '" data-add="' + s.id + '">' + (owned ? '✓ In protocol' : 'Add to protocol +') + '</button>' +
          '</div>' +
        '</div>'
      );
      grid.appendChild(card);
    });
    $$('[data-add]', grid).forEach((b) => b.addEventListener('click', () => {
      if (inProtocol(b.dataset.add)) { removeItem(b.dataset.add); } else { addItem(b.dataset.add); }
    }));
  }

  /* ---------- orders ---------- */
  async function loadOrders() {
    try {
      const data = await P.api('/api/orders');
      const panel = $('#ordersPanel');
      if (!data.orders.length) { panel.innerHTML = '<div class="order-empty">No reorders yet — reorder a supplement above and it will appear here.</div>'; return; }
      panel.innerHTML = data.orders.slice(0, 8).map((o) => {
        const d = new Date(o.createdAt);
        const when = d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' });
        return '<div class="order-row"><div><b style="color:#fff">' + P.esc(o.suppName) + '</b><div class="ret">' + P.esc(o.retailerName) + ' · ' + when + '</div></div><div class="amt">' + P.fmt(o.price) + '</div></div>';
      }).join('');
    } catch (e) { /* ignore */ }
  }

  /* ---------- boot ---------- */
  function initModal() {
    $('#modalClose').addEventListener('click', closeModal);
    $('#modalConfirm').addEventListener('click', confirmReorder);
    $('#modalOverlay').addEventListener('click', (e) => { if (e.target.id === 'modalOverlay') closeModal(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
  }

  function applyUser(user) {
    if (!user) { window.location.href = '/login?next=/app'; return; }
    const first = user.name.split(' ')[0];
    $('#welcomeTitle').textContent = first + "'s Protocol";
    const planLabel = { free: 'Free plan', pro: 'Protocol Pro', coach: 'Protocol Coach' }[user.plan] || 'Protocol';
    $('#planBadge').textContent = planLabel;
    if (user.isDemo) {
      const btn = $('#resetDemoBtn');
      btn.style.display = '';
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          const data = await P.api('/api/auth/demo/reset', { method: 'POST' });
          PROTOCOL = data;
          Object.keys(doseTargets).forEach((k) => delete doseTargets[k]);
          renderTracker();
          renderDB();
          loadOrders();
          P.toast('Demo reset', 'The demo protocol is back to its starting state', '↺');
        } catch (e) { P.toast('Reset failed', e.message, '⚠', true); }
        btn.disabled = false;
      });
    }
  }

  async function load(user) {
    applyUser(user);
    try {
      const [proto, sup, boot] = await Promise.all([
        P.api('/api/protocol'),
        P.api('/api/supplements'),
        P.api('/api/bootstrap')
      ]);
      PROTOCOL = proto;
      CATALOGUE = sup.items;
      CATEGORIES = boot.categories;
    } catch (e) {
      if (e.status === 401) { window.location.href = '/login?next=/app'; return; }
      $('#protocolList').innerHTML = '<div class="tracker-empty"><p>Could not load your protocol. Please refresh.</p></div>';
      return;
    }
    initModal();
    renderFilters();
    renderTracker();
    renderDB();
    loadOrders();
    $('#dbSearch').addEventListener('input', (e) => { searchTerm = e.target.value; renderDB(); });
    setInterval(tickCountdowns, 1000);
  }

  // common.js dispatches protocol:ready with the resolved user
  P.onReady((user) => load(user));
})();
