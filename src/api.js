'use strict';

const store = require('./store');
const auth = require('./auth');

/* ---------------- HTTP helpers ---------------- */

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    let tooBig = false;
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1e6) { tooBig = true; req.destroy(); } // 1MB cap
    });
    req.on('end', () => {
      if (tooBig) return resolve({});
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); } catch (e) { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

function isEmail(s) {
  return typeof s === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

/* ---------------- Enrichment ---------------- */

// Attach computed price fields to a catalogue supplement.
function enrichSupplement(s) {
  const cheapest = store.cheapestRetailer(s);
  const prices = store.getRetailers()
    .filter((r) => s.prices[r.key] != null)
    .map((r) => ({ key: r.key, name: r.name, mark: r.mark, url: r.url, price: s.prices[r.key] }))
    .sort((a, b) => a.price - b.price);
  return {
    id: s.id, name: s.name, brand: s.brand, icon: s.icon, category: s.category,
    serving: s.serving, servings: s.servings, daily: s.daily,
    perServe: +(cheapest.price / s.servings).toFixed(2),
    cheapest, prices
  };
}

// Turn a stored protocol item into a rich object for the dashboard.
function enrichProtocolItem(item) {
  const s = store.getSupplement(item.suppId);
  if (!s) return null;
  const perDay = store.effectiveDaily(s, item.frequency);
  const daysPerPack = perDay > 0 ? s.servings / perDay : Infinity;
  const daysLeft = store.daysLeftFor(item);
  const cheapest = store.cheapestRetailer(s);
  const monthlyCost = +(cheapest.price * (30 / daysPerPack)).toFixed(2);
  const status = daysLeft <= 3 ? 'critical' : (daysLeft < 7 ? 'low' : 'ok');
  return {
    suppId: s.id, name: s.name, brand: s.brand, icon: s.icon, category: s.category,
    serving: s.serving, servings: s.servings, daily: s.daily,
    frequency: item.frequency,
    frequencyLabel: store.freqLabel(item.frequency),
    pct: item.pct, daysLeft, status, monthlyCost,
    runOutAt: Date.now() + daysLeft * 86400 * 1000,
    perServe: +(cheapest.price / s.servings).toFixed(2),
    cheapest, addedAt: item.addedAt, updatedAt: item.updatedAt
  };
}

function protocolSummary(userId) {
  const items = store.getProtocol(userId).map(enrichProtocolItem).filter(Boolean);
  const lowCount = items.filter((i) => i.daysLeft < 7).length;
  const monthlySpend = +items.reduce((sum, i) => sum + i.monthlyCost, 0).toFixed(2);
  return { items, count: items.length, lowCount, monthlySpend };
}

function enrichLibraryEntry(p, inProtocol) {
  const supps = p.supps.map((id) => {
    const s = store.getSupplement(id);
    return s ? { id: s.id, name: s.name, icon: s.icon, frequency: (p.freq && p.freq[id]) || 'daily' } : null;
  }).filter(Boolean);
  const costRange = store.libraryCostRange(p);
  const owned = p.supps.every((id) => inProtocol.has(id));
  return {
    id: p.id, type: p.type || 'stack', name: p.name, tag: p.tag,
    goal: p.goal, goalKey: p.goalKey || null, author: p.author || null,
    desc: p.desc, supps, costRange, owned
  };
}

/* ---------------- Router ---------------- */

const PLANS = ['free', 'pro', 'coach'];
const RESTOCK_MODES = ['approve', 'auto'];

async function handleApi(req, res, pathname) {
  const method = req.method.toUpperCase();
  const user = auth.getSessionUser(req);

  const requireAuth = () => {
    if (!user) { sendJson(res, 401, { error: 'auth_required', message: 'Please sign in to continue.' }); return false; }
    return true;
  };

  /* ---- Reference / public data ---- */

  if (pathname === '/api/health' && method === 'GET') {
    return sendJson(res, 200, { ok: true, time: Date.now() });
  }

  if (pathname === '/api/bootstrap' && method === 'GET') {
    // Single call the front-end uses to hydrate reference data + session.
    return sendJson(res, 200, {
      user: store.publicUser(user),
      retailers: store.getRetailers(),
      categories: store.getCategories(),
      goals: store.getGoals(),
      frequencies: store.getFrequencies().map((f) => ({ key: f.key, label: f.label })),
      coaches: store.getCoaches(),
      testimonials: store.getTestimonials()
    });
  }

  if (pathname === '/api/supplements' && method === 'GET') {
    const url = new URL(req.url, 'http://localhost');
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const cat = url.searchParams.get('category') || 'All';
    let list = store.getCatalogue();
    if (cat && cat !== 'All') list = list.filter((s) => s.category === cat);
    if (q) list = list.filter((s) => (s.name + ' ' + s.brand + ' ' + s.category).toLowerCase().includes(q));
    const inProtocol = user ? new Set(store.getProtocol(user.id).map((p) => p.suppId)) : new Set();
    const items = list.map((s) => {
      const e = enrichSupplement(s);
      e.inProtocol = inProtocol.has(s.id);
      return e;
    });
    return sendJson(res, 200, { items, total: items.length });
  }

  if (pathname === '/api/library' && method === 'GET') {
    const inProtocol = user ? new Set(store.getProtocol(user.id).map((p) => p.suppId)) : new Set();
    const library = store.getLibrary().map((p) => enrichLibraryEntry(p, inProtocol));
    return sendJson(res, 200, { library, goals: store.getGoals() });
  }

  if (pathname === '/api/coaches' && method === 'GET') {
    return sendJson(res, 200, { coaches: store.getCoaches() });
  }

  /* ---- Auth ---- */

  if (pathname === '/api/auth/signup' && method === 'POST') {
    const body = await readBody(req);
    const name = (body.name || '').trim();
    const email = (body.email || '').trim();
    const password = body.password || '';
    const plan = PLANS.includes(body.plan) ? body.plan : 'free';
    if (name.length < 2) return sendJson(res, 400, { error: 'invalid_name', message: 'Please enter your name.' });
    if (!isEmail(email)) return sendJson(res, 400, { error: 'invalid_email', message: 'Please enter a valid email address.' });
    if (password.length < 6) return sendJson(res, 400, { error: 'weak_password', message: 'Password must be at least 6 characters.' });
    if (store.findUserByEmail(email)) return sendJson(res, 409, { error: 'email_taken', message: 'An account with that email already exists.' });
    const created = store.createUser({ name, email, password, plan });
    auth.setSessionCookie(res, created.id);
    return sendJson(res, 201, { user: store.publicUser(created) });
  }

  if (pathname === '/api/auth/login' && method === 'POST') {
    const body = await readBody(req);
    const email = (body.email || '').trim();
    const password = body.password || '';
    const u = store.findUserByEmail(email);
    if (!u || !store.verifyPassword(password, u.salt, u.hash)) {
      return sendJson(res, 401, { error: 'bad_credentials', message: 'Incorrect email or password.' });
    }
    auth.setSessionCookie(res, u.id);
    return sendJson(res, 200, { user: store.publicUser(u) });
  }

  if (pathname === '/api/auth/demo' && method === 'POST') {
    const u = store.findUserByEmail('demo@protocol.health');
    if (!u) return sendJson(res, 500, { error: 'no_demo', message: 'Demo account unavailable.' });
    auth.setSessionCookie(res, u.id);
    return sendJson(res, 200, { user: store.publicUser(u) });
  }

  if (pathname === '/api/auth/demo/reset' && method === 'POST') {
    if (!requireAuth()) return;
    if (!user.isDemo) return sendJson(res, 403, { error: 'forbidden', message: 'Only the demo account can be reset.' });
    store.resetDemoProtocol(user.id);
    return sendJson(res, 200, protocolSummary(user.id));
  }

  if (pathname === '/api/auth/logout' && method === 'POST') {
    auth.clearSessionCookie(res);
    return sendJson(res, 200, { ok: true });
  }

  if (pathname === '/api/auth/me' && method === 'GET') {
    return sendJson(res, 200, { user: store.publicUser(user) });
  }

  if (pathname === '/api/auth/plan' && method === 'POST') {
    if (!requireAuth()) return;
    const body = await readBody(req);
    if (!PLANS.includes(body.plan)) return sendJson(res, 400, { error: 'invalid_plan' });
    const updated = store.setUserPlan(user.id, body.plan);
    return sendJson(res, 200, { user: store.publicUser(updated) });
  }

  /* ---- Settings (approve-before-buying vs auto-restock) ---- */

  if (pathname === '/api/settings' && method === 'POST') {
    if (!requireAuth()) return;
    const body = await readBody(req);
    const patch = {};
    if (body.restockMode !== undefined) {
      if (!RESTOCK_MODES.includes(body.restockMode)) return sendJson(res, 400, { error: 'invalid_mode', message: 'Restock mode must be approve or auto.' });
      patch.restockMode = body.restockMode;
    }
    if (body.alertDays !== undefined) {
      const n = parseInt(body.alertDays, 10);
      if (!(n >= 1 && n <= 30)) return sendJson(res, 400, { error: 'invalid_alert_days', message: 'Alert window must be 1–30 days.' });
      patch.alertDays = n;
    }
    const updated = store.setUserSettings(user.id, patch);
    // Switching to auto takes effect immediately on anything already low.
    const autoOrders = store.autoRestock(user.id);
    return sendJson(res, 200, { user: store.publicUser(updated), autoOrders, ...protocolSummary(user.id) });
  }

  /* ---- Protocol (auth required) ---- */

  if (pathname === '/api/protocol' && method === 'GET') {
    if (!requireAuth()) return;
    // Auto-restock fires on dashboard load when enabled.
    const autoOrders = store.autoRestock(user.id);
    return sendJson(res, 200, { ...protocolSummary(user.id), autoOrders });
  }

  if (pathname === '/api/protocol/add' && method === 'POST') {
    if (!requireAuth()) return;
    const body = await readBody(req);
    const result = store.addToProtocol(user.id, body.suppId, body.frequency);
    if (result.error === 'unknown_supplement') return sendJson(res, 404, { error: result.error, message: 'Supplement not found.' });
    if (result.error === 'already_added') return sendJson(res, 200, { ...protocolSummary(user.id), already: true });
    return sendJson(res, 201, protocolSummary(user.id));
  }

  if (pathname === '/api/protocol/add-stack' && method === 'POST') {
    if (!requireAuth()) return;
    const body = await readBody(req);
    const result = store.addStack(user.id, body.libraryId);
    if (result.error) return sendJson(res, 404, { error: result.error, message: 'Protocol not found.' });
    return sendJson(res, 201, { ...protocolSummary(user.id), added: result.added, name: result.name });
  }

  // /api/protocol/:suppId            DELETE  remove
  // /api/protocol/:suppId/quote      GET     smart restock quote
  // /api/protocol/:suppId/reorder    POST    place reorder (optionally bundled)
  // /api/protocol/:suppId/frequency  POST    change serving frequency
  if (pathname.startsWith('/api/protocol/')) {
    if (!requireAuth()) return;
    const rest = pathname.slice('/api/protocol/'.length);

    if (rest.endsWith('/quote') && method === 'GET') {
      const suppId = decodeURIComponent(rest.slice(0, -'/quote'.length));
      const result = store.quote(user.id, suppId);
      if (result.error) return sendJson(res, 404, { error: result.error, message: 'Supplement not found.' });
      return sendJson(res, 200, result);
    }

    if (rest.endsWith('/reorder') && method === 'POST') {
      const suppId = decodeURIComponent(rest.slice(0, -'/reorder'.length));
      const body = await readBody(req);
      const result = store.reorder(user.id, suppId, body.retailerKey, body.bundleWith);
      if (result.error) return sendJson(res, 400, { error: result.error, message: 'Not in your protocol.' });
      return sendJson(res, 200, { ...protocolSummary(user.id), orders: result.orders });
    }

    if (rest.endsWith('/frequency') && method === 'POST') {
      const suppId = decodeURIComponent(rest.slice(0, -'/frequency'.length));
      const body = await readBody(req);
      const result = store.setFrequency(user.id, suppId, body.frequency);
      if (result.error) return sendJson(res, 400, { error: result.error, message: 'Could not update frequency.' });
      return sendJson(res, 200, protocolSummary(user.id));
    }

    if (method === 'DELETE') {
      const suppId = decodeURIComponent(rest);
      const result = store.removeFromProtocol(user.id, suppId);
      if (result.error) return sendJson(res, 404, { error: result.error, message: 'Not in your protocol.' });
      return sendJson(res, 200, protocolSummary(user.id));
    }
  }

  if (pathname === '/api/orders' && method === 'GET') {
    if (!requireAuth()) return;
    return sendJson(res, 200, { orders: store.getOrders(user.id) });
  }

  /* ---- Contact ---- */

  if (pathname === '/api/contact' && method === 'POST') {
    const body = await readBody(req);
    const name = (body.name || '').trim();
    const email = (body.email || '').trim();
    const message = (body.message || '').trim();
    if (name.length < 2 || !isEmail(email) || message.length < 5) {
      return sendJson(res, 400, { error: 'invalid', message: 'Please fill in all fields.' });
    }
    store.addMessage({ name, email, message });
    return sendJson(res, 201, { ok: true, message: "Thanks — we'll be in touch shortly." });
  }

  // Unmatched API route
  return sendJson(res, 404, { error: 'not_found', message: 'Unknown API endpoint.' });
}

module.exports = { handleApi, sendJson };
