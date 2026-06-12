/* =========================================================
   PROTOCOL — landing page interactive demo
   A local, non-persisted playground so anyone (no login) can
   experience the tracker + repository. Real data comes from the
   API; protocol state lives in memory and resets on refresh.
   ========================================================= */
(function () {
  'use strict';
  const P = window.Protocol;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  let CATALOGUE = [];     // enriched supplements from API
  let LIBRARY = [];       // expert protocols from API
  let RETAILERS = [];
  let CATEGORIES = [];
  const byId = (id) => CATALOGUE.find((c) => c.id === id);

  // Local demo protocol: { id, pct }
  let PROTOCOL = [
    { id: 'creatine', pct: 0.60 },
    { id: 'mag', pct: 0.20 },
    { id: 'lions', pct: 0.08 },
    { id: 'd3k2', pct: 0.82 }
  ];

  const doseTargets = {};
  let activeCat = 'All', searchTerm = '';

  /* ---------- compute helpers ---------- */
  function daysLeft(item) {
    const s = byId(item.id);
    if (!s) return 0;
    const totalDays = s.servings / s.daily;
    return Math.max(0, Math.round(totalDays * item.pct));
  }
  function statusClass(d) { return d <= 3 ? 'crit' : (d < 7 ? 'low' : 'ok'); }
  function monthlyCost(item) {
    const s = byId(item.id);
    const daysPerPack = s.servings / s.daily;
    return s.cheapest.price * (30 / daysPerPack);
  }

  /* ---------- tracker ---------- */
  function renderTracker(animateId) {
    const list = $('#protocolList');
    if (!list) return;
    list.innerHTML = '';
    if (PROTOCOL.length === 0) {
      list.innerHTML = '<div class="tracker-empty"><div class="big">🧬</div><p>Your protocol is empty. Add supplements from the repository below.</p></div>';
    }
    let lowCount = 0, spend = 0;
    PROTOCOL.forEach((item) => {
      const s = byId(item.id);
      if (!s) return;
      const d = daysLeft(item);
      const cls = statusClass(d);
      if (d < 7) lowCount++;
      spend += monthlyCost(item);
      const pctWidth = Math.max(4, Math.round(item.pct * 100));
      const row = P.el(
        '<div class="supp-row' + (animateId === item.id ? ' added' : '') + '">' +
          '<div class="supp-ico">' + s.icon + '</div>' +
          '<div class="supp-main">' +
            '<div class="supp-name">' + P.esc(s.name) + ' <span class="supp-tag">' + s.category + '</span></div>' +
            '<div class="supp-dose">' + P.esc(s.serving) + ' · ' + P.esc(s.brand) + '</div>' +
            '<div class="supp-progress">' +
              '<div class="supp-bar"><i class="' + (cls === 'ok' ? '' : cls) + '" style="width:' + pctWidth + '%"></i></div>' +
              '<div class="supp-daysleft ' + cls + '">' + d + ' days left</div>' +
            '</div>' +
            '<div class="supp-next">' +
              '<span class="supp-runout">📅 Runs out ~<b>' + new Date(Date.now() + d * 86400000).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }) + '</b></span>' +
              '<span style="margin:0 4px;color:var(--line-strong)">·</span>' +
              '⏱ Next dose in <b data-next>—</b>' +
            '</div>' +
          '</div>' +
          '<div class="supp-right">' +
            '<div class="supp-price">from <b>' + P.fmt(s.cheapest.price) + '</b></div>' +
            '<button class="supp-reorder" data-reorder="' + item.id + '">' + (d < 7 ? '⚠ Reorder' : 'Reorder') + ' ↻</button>' +
            '<button class="supp-remove" data-remove="' + item.id + '" title="Remove">×</button>' +
          '</div>' +
        '</div>'
      );
      list.appendChild(row);
    });
    $('#suppCount').textContent = PROTOCOL.length;
    $('#statActive').textContent = PROTOCOL.length;
    $('#statLow').textContent = lowCount;
    $('#statSpend').textContent = '$' + Math.round(spend);
    $$('[data-reorder]', list).forEach((b) => b.addEventListener('click', () => openReorder(b.dataset.reorder)));
    $$('[data-remove]', list).forEach((b) => b.addEventListener('click', () => removeFromProtocol(b.dataset.remove)));
    tickCountdowns();
  }

  function seedDoseTargets() {
    const now = Date.now();
    PROTOCOL.forEach((item, i) => {
      if (!doseTargets[item.id]) doseTargets[item.id] = now + (2 + (i * 3.37 % 16) + Math.random() * 1.5) * 3600 * 1000;
    });
  }
  function tickCountdowns() {
    const now = Date.now();
    $$('#protocolList .supp-row').forEach((row, i) => {
      const item = PROTOCOL[i];
      if (!item) return;
      let target = doseTargets[item.id];
      if (target == null || target <= now) { doseTargets[item.id] = now + (6 + i * 2) * 3600 * 1000; target = doseTargets[item.id]; }
      const diff = Math.max(0, target - now);
      const h = Math.floor(diff / 3600000), m = Math.floor((diff % 3600000) / 60000), sec = Math.floor((diff % 60000) / 1000);
      const el = $('[data-next]', row);
      if (el) el.textContent = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
    });
  }
  function drainSupply() {
    let changed = false;
    PROTOCOL.forEach((item) => {
      const before = daysLeft(item);
      item.pct = Math.max(0, item.pct - 0.0008);
      if (daysLeft(item) !== before) changed = true;
    });
    if (changed) renderTracker();
  }

  /* ---------- reorder modal ---------- */
  let pendingReorder = null;
  function openReorder(id) {
    const s = byId(id);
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
    $('#modalOverlay').classList.add('open');
  }
  function closeModal() { $('#modalOverlay').classList.remove('open'); pendingReorder = null; }
  function confirmReorder() {
    if (!pendingReorder) return;
    const s = byId(pendingReorder);
    const item = PROTOCOL.find((p) => p.id === pendingReorder);
    if (item) item.pct = 1;
    delete doseTargets[pendingReorder];
    closeModal();
    renderTracker();
    seedDoseTargets();
    P.toast('Reorder placed', 'Supply topped up — ' + s.name + ' back to 100%', '↻');
  }

  /* ---------- add / remove ---------- */
  function addToProtocol(id) {
    if (PROTOCOL.some((p) => p.id === id)) { P.toast('Already in your protocol', byId(id).name + ' is already tracking', 'ℹ'); return; }
    PROTOCOL.push({ id, pct: 1 });
    seedDoseTargets();
    renderTracker(id);
    renderDB();
    P.toast('Added to your protocol', byId(id).name + ' is now tracking automatically', '➕');
    if (window.innerWidth < 980) $('#tracker').scrollIntoView({ behavior: 'smooth' });
  }
  function removeFromProtocol(id) {
    const name = byId(id) ? byId(id).name : 'Supplement';
    PROTOCOL = PROTOCOL.filter((p) => p.id !== id);
    renderTracker();
    renderDB();
    P.toast('Removed from protocol', name + ' is no longer tracked', '–');
  }

  /* ---------- database ---------- */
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
    if (results.length === 0) { grid.innerHTML = '<div class="db-empty">No supplements match "<b>' + P.esc(searchTerm) + '</b>". Try another search.</div>'; return; }
    results.forEach((s) => {
      const inProto = PROTOCOL.some((p) => p.id === s.id);
      const card = P.el(
        '<div class="db-card">' +
          '<div class="db-card-top"><div class="db-ico">' + s.icon + '</div><div><h4>' + P.esc(s.name) + '</h4><div class="db-brand">' + P.esc(s.brand) + '</div></div></div>' +
          '<div class="db-meta"><span>' + s.category + '</span><span>' + P.esc(s.serving) + '</span><span>' + s.servings + ' servings</span></div>' +
          '<div class="db-price-row">' +
            '<div class="db-price"><div class="from">from</div><div class="amt">' + P.fmt(s.cheapest.price) + '</div><div class="ret">' + P.esc(s.cheapest.name) + ' · ' + P.fmt(s.perServe) + '/serve</div></div>' +
            '<button class="db-add' + (inProto ? ' in-protocol' : '') + '" data-add="' + s.id + '">' + (inProto ? '✓ In protocol' : 'Add to protocol +') + '</button>' +
          '</div>' +
        '</div>'
      );
      grid.appendChild(card);
    });
    $$('[data-add]', grid).forEach((b) => b.addEventListener('click', () => addToProtocol(b.dataset.add)));
  }

  /* ---------- library preview ---------- */
  function renderLibPreview() {
    const grid = $('#libPreview');
    if (!grid) return;
    grid.innerHTML = '';
    LIBRARY.slice(0, 3).forEach((p, i) => {
      const range = p.costRange.min === p.costRange.max
        ? '~<b>$' + p.costRange.min + '</b>/mo'
        : '<b>$' + p.costRange.min + '–$' + p.costRange.max + '</b>/mo';
      const card = P.el(
        '<div class="lib-card reveal d' + ((i % 3) + 1) + '">' +
          '<div class="lib-top"><h3>' + P.esc(p.name) + '</h3><span class="goal-tag goal-' + p.goal + '">' + p.tag + '</span></div>' +
          '<div class="lib-supps">' + p.supps.map((s) => '<div class="lib-supp"><span class="b">' + s.icon + '</span>' + P.esc(s.name) + '</div>').join('') + '</div>' +
          '<p class="lib-desc">' + P.esc(p.desc) + '</p>' +
          '<div class="lib-foot"><div class="lib-cost">' + range + '</div><button class="lib-add" data-stack="' + p.id + '">Add to my protocol →</button></div>' +
        '</div>'
      );
      grid.appendChild(card);
    });
    P.initReveal(grid);
    $$('[data-stack]', grid).forEach((b) => b.addEventListener('click', () => {
      const proto = LIBRARY.find((l) => l.id === b.dataset.stack);
      let added = 0;
      proto.supps.forEach((sp) => { if (!PROTOCOL.some((x) => x.id === sp.id)) { PROTOCOL.push({ id: sp.id, pct: 1 }); added++; } });
      seedDoseTargets();
      renderTracker();
      renderDB();
      P.toast(proto.name + ' added', added > 0 ? added + ' supplements added to your protocol' : 'All items already in your protocol', '🧬');
      if (window.innerWidth < 980) $('#tracker').scrollIntoView({ behavior: 'smooth' });
    }));
  }

  /* ---------- partner logos ---------- */
  function renderLogos() {
    const track = $('#logoTrack');
    if (!track) return;
    const tiles = RETAILERS.map((r) =>
      '<div class="logo-tile"><div class="logo-mark">' + r.mark + '</div><div class="logo-name">' + P.esc(r.name) + '<small>Verified partner</small></div></div>'
    ).join('');
    track.innerHTML = tiles + tiles;
  }

  /* ---------- modal + search wiring ---------- */
  function initModal() {
    $('#modalClose').addEventListener('click', closeModal);
    $('#modalConfirm').addEventListener('click', confirmReorder);
    $('#modalOverlay').addEventListener('click', (e) => { if (e.target.id === 'modalOverlay') closeModal(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
  }

  /* ---------- boot ---------- */
  async function load() {
    try {
      const [sup, lib, boot] = await Promise.all([
        P.api('/api/supplements'),
        P.api('/api/library'),
        P.api('/api/bootstrap')
      ]);
      CATALOGUE = sup.items;
      LIBRARY = lib.library;
      RETAILERS = boot.retailers;
      CATEGORIES = boot.categories;
    } catch (e) {
      $('#protocolList').innerHTML = '<div class="tracker-empty"><p>Could not load the demo. Please refresh.</p></div>';
      return;
    }
    renderLogos();
    renderFilters();
    renderDB();
    renderLibPreview();
    seedDoseTargets();
    renderTracker();
    initModal();
    $('#dbSearch').addEventListener('input', (e) => { searchTerm = e.target.value; renderDB(); });
    setInterval(tickCountdowns, 1000);
    setInterval(drainSupply, 4000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load);
  else load();
})();
