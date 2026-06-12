/* =========================================================
   PROTOCOL — dashboard (server-persisted tracker)
   Frequency-aware supply maths, smart restock quotes with
   shipping + bundle suggestions, approve/auto restock modes.
   ========================================================= */
(function () {
  'use strict';
  const P = window.Protocol;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  let CATALOGUE = [];                 // full catalogue with price arrays
  let PROTOCOL = { items: [], count: 0, lowCount: 0, monthlySpend: 0 };
  let CATEGORIES = [];
  let FREQUENCIES = [];
  let SETTINGS = { restockMode: 'approve', alertDays: 7 };
  const catById = (id) => CATALOGUE.find((c) => c.id === id);
  const doseTargets = {};
  let activeCat = 'All', searchTerm = '';

  const cssStatus = (s) => (s === 'critical' ? 'crit' : (s === 'low' ? 'low' : 'ok'));
  const fmtDate = (ts) => new Date(ts).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });

  /* ---------- tracker ---------- */
  function renderTracker() {
    const list = $('#protocolList');
    list.innerHTML = '';
    if (PROTOCOL.items.length === 0) {
      list.innerHTML = '<div class="tracker-empty"><div class="big">🧬</div><p>Your protocol is empty. Search below to add your first supplement, or start from a <a href="/library" style="color:var(--green)">template</a>.</p></div>';
    }
    PROTOCOL.items.forEach((it) => {
      const cls = cssStatus(it.status);
      const pctWidth = Math.max(4, Math.round(it.pct * 100));
      const freqOptions = FREQUENCIES.map((f) =>
        '<option value="' + f.key + '"' + (f.key === it.frequency ? ' selected' : '') + '>' + f.label + '</option>'
      ).join('');
      const row = P.el(
        '<div class="supp-row" data-id="' + it.suppId + '">' +
          '<div class="supp-ico">' + it.icon + '</div>' +
          '<div class="supp-main">' +
            '<div class="supp-name">' + P.esc(it.name) + ' <span class="supp-tag">' + it.category + '</span>' +
              '<select class="freq-select" data-freq="' + it.suppId + '" title="Serving frequency">' + freqOptions + '</select>' +
            '</div>' +
            '<div class="supp-dose">' + P.esc(it.serving) + ' · ' + P.esc(it.brand) + '</div>' +
            '<div class="supp-progress">' +
              '<div class="supp-bar"><i class="' + (cls === 'ok' ? '' : cls) + '" style="width:' + pctWidth + '%"></i></div>' +
              '<div class="supp-daysleft ' + cls + '">' + it.daysLeft + ' days left</div>' +
            '</div>' +
            '<div class="supp-next">' +
              '<span class="supp-runout">📅 Runs out ~<b>' + fmtDate(it.runOutAt) + '</b></span>' +
              '<span style="margin:0 4px;color:var(--line-strong)">·</span>' +
              '⏱ Next dose in <b data-next>—</b>' +
            '</div>' +
          '</div>' +
          '<div class="supp-right">' +
            '<div class="supp-price">from <b>' + P.fmt(it.cheapest.price) + '</b></div>' +
            '<div class="per-serve">' + P.fmt(it.perServe) + ' / serve</div>' +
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
    $$('[data-freq]', list).forEach((sel) => sel.addEventListener('change', () => setFrequency(sel.dataset.freq, sel.value)));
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

  /* ---------- frequency ---------- */
  async function setFrequency(id, frequency) {
    try {
      const data = await P.api('/api/protocol/' + encodeURIComponent(id) + '/frequency', { method: 'POST', body: { frequency } });
      PROTOCOL = data;
      renderTracker();
      const it = PROTOCOL.items.find((x) => x.suppId === id);
      if (it) P.toast('Schedule updated', it.name + ' · ' + it.frequencyLabel + ' — runs out ~' + fmtDate(it.runOutAt), '📅');
    } catch (e) { P.toast('Could not update', e.message, '⚠', true); }
  }

  /* ---------- smart restock (quote-powered modal) ---------- */
  let pending = null; // { suppId, retailerKey, bundleWith, label }
  async function openReorder(id) {
    const s = catById(id);
    if (!s) return;
    $('#modalTitle').textContent = 'Restock ' + s.name;
    $('#modalSub').textContent = 'Delivered prices (including shipping) across partner retailers — cheapest first.';
    $('#modalPriceList').innerHTML = '<div class="loading-block" style="padding:20px 0">Comparing stores…</div>';
    $('#bundleTip').innerHTML = '';
    $('#modalConfirm').disabled = true;
    $('#modalConfirm').textContent = 'Comparing…';
    $('#modalOverlay').classList.add('open');

    let q;
    try { q = await P.api('/api/protocol/' + encodeURIComponent(id) + '/quote'); }
    catch (e) { closeModal(); P.toast('Quote failed', e.message, '⚠', true); return; }

    const listEl = $('#modalPriceList');
    listEl.innerHTML = '';
    q.options.forEach((o, idx) => {
      const isBest = idx === 0;
      const shipLine = o.shipping === 0
        ? '<span class="ship-line free">free shipping</span>'
        : '<span class="ship-line">+ ' + P.fmt(o.shipping) + ' shipping</span>';
      listEl.appendChild(P.el(
        '<div class="price-opt' + (isBest ? ' best' : '') + '">' +
          '<div class="ret-name"><span class="ret-mark">' + o.mark + '</span>' + P.esc(o.name) + (isBest ? '<span class="best-flag">Cheapest today</span>' : '') + '</div>' +
          '<div class="ret-detail"><span class="ret-price">' + P.fmt(o.total) + '</span>' + shipLine + '</div>' +
        '</div>'
      ));
    });

    // The pitch line, live: "Store B is cheaper if you add one more item for free shipping."
    if (q.bundle) {
      const b = q.bundle;
      $('#bundleTip').appendChild(P.el(
        '<div class="bundle-tip">' +
          '<div class="bt-head">💡 Smart restock</div>' +
          '<p><b>' + P.esc(b.retailer.name) + '</b> is cheaper if you add <b>' + b.add.icon + ' ' + P.esc(b.add.name) + '</b>' +
            ' (' + b.add.daysLeft + ' days left)' +
            (b.freeShipping ? ' to unlock free shipping' : '') +
            ' — both for <b>' + P.fmt(b.bundleTotal) + '</b> instead of ' + P.fmt(b.separateTotal) + ' separately.' +
            ' <span class="bt-save">Save ' + P.fmt(b.savings) + '</span></p>' +
          '<button class="btn btn-ghost" id="bundleBtn">Restock both · ' + P.fmt(b.bundleTotal) + '</button>' +
        '</div>'
      ));
      $('#bundleBtn').addEventListener('click', () => {
        pending = { suppId: id, retailerKey: b.retailer.key, bundleWith: b.add.suppId,
          label: s.name + ' + ' + b.add.name + ' from ' + b.retailer.name };
        confirmReorder();
      });
    }

    const best = q.best;
    pending = { suppId: id, retailerKey: best.key, bundleWith: null, label: s.name + ' from ' + best.name };
    const btn = $('#modalConfirm');
    btn.disabled = false;
    btn.textContent = 'Reorder from ' + best.name + ' · ' + P.fmt(best.total);
  }

  function closeModal() { $('#modalOverlay').classList.remove('open'); pending = null; }

  async function confirmReorder() {
    if (!pending) return;
    const job = pending;
    const btn = $('#modalConfirm');
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
    try {
      const data = await P.api('/api/protocol/' + encodeURIComponent(job.suppId) + '/reorder',
        { method: 'POST', body: { retailerKey: job.retailerKey, bundleWith: job.bundleWith } });
      PROTOCOL = data;
      delete doseTargets[job.suppId];
      if (job.bundleWith) delete doseTargets[job.bundleWith];
      closeModal();
      renderTracker();
      loadOrders();
      P.toast('Reorder placed', job.label + ' — supply topped up', '↻');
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

  /* ---------- auto-restock setting ---------- */
  function reflectRestockMode() {
    $('#restockSwitch').checked = SETTINGS.restockMode === 'auto';
    $('#restockHint').textContent = SETTINGS.restockMode === 'auto'
      ? 'Reorders at the best price under ' + SETTINGS.alertDays + ' days'
      : 'You approve every reorder';
  }
  function announceAutoOrders(autoOrders) {
    (autoOrders || []).forEach((o, i) => {
      setTimeout(() => P.toast('Auto-restocked', o.suppName + ' from ' + o.retailerName + ' · ' + P.fmt(o.price), '🤖'), i * 600);
    });
  }
  async function toggleRestockMode(on) {
    try {
      const data = await P.api('/api/settings', { method: 'POST', body: { restockMode: on ? 'auto' : 'approve' } });
      SETTINGS = data.user.settings;
      PROTOCOL = { items: data.items, count: data.count, lowCount: data.lowCount, monthlySpend: data.monthlySpend };
      reflectRestockMode();
      renderTracker();
      if (on && data.autoOrders && data.autoOrders.length) {
        announceAutoOrders(data.autoOrders);
        loadOrders();
      } else {
        P.toast(on ? 'Auto-restock on' : 'Auto-restock off',
          on ? 'Protocol will reorder automatically when supply runs low' : 'You will approve every reorder before it is placed',
          on ? '🤖' : '✓');
      }
    } catch (e) {
      P.toast('Could not update setting', e.message, '⚠', true);
      reflectRestockMode();
    }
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
            '<div class="db-price"><div class="from">from</div><div class="amt">' + P.fmt(s.cheapest.price) + '</div><div class="ret">' + P.esc(s.cheapest.name) + ' · ' + P.fmt(s.perServe) + '/serve</div></div>' +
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
        const autoBadge = o.auto ? ' <span class="supp-tag" style="margin-left:6px">Auto</span>' : '';
        return '<div class="order-row"><div><b style="color:#fff">' + P.esc(o.suppName) + '</b>' + autoBadge + '<div class="ret">' + P.esc(o.retailerName) + ' · ' + when + '</div></div><div class="amt">' + P.fmt(o.price) + '</div></div>';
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
    SETTINGS = user.settings || SETTINGS;
    const first = user.name.split(' ')[0];
    $('#welcomeTitle').textContent = first + "'s Protocol";
    const planLabel = { free: 'Free plan', pro: 'Protocol Pro', coach: 'Protocol Coach' }[user.plan] || 'Protocol';
    $('#planBadge').textContent = planLabel;
    reflectRestockMode();
    $('#restockSwitch').addEventListener('change', (e) => toggleRestockMode(e.target.checked));
    if (user.isDemo) {
      const btn = $('#resetDemoBtn');
      btn.style.display = '';
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          const data = await P.api('/api/auth/demo/reset', { method: 'POST' });
          PROTOCOL = data;
          SETTINGS = { restockMode: 'approve', alertDays: 7 };
          Object.keys(doseTargets).forEach((k) => delete doseTargets[k]);
          reflectRestockMode();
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
    if (!user) return;
    try {
      const [proto, sup, boot] = await Promise.all([
        P.api('/api/protocol'),
        P.api('/api/supplements'),
        P.api('/api/bootstrap')
      ]);
      PROTOCOL = proto;
      CATALOGUE = sup.items;
      CATEGORIES = boot.categories;
      FREQUENCIES = boot.frequencies;
      if (proto.autoOrders && proto.autoOrders.length) { announceAutoOrders(proto.autoOrders); }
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
