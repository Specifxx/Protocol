'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const seed = require('./seed');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

/**
 * Tiny JSON document store with atomic writes. Not built for scale —
 * built to make this demo a genuinely working, persistent website with
 * zero external dependencies.
 */

let db = null;

function hashPassword(password, salt) {
  const useSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, useSalt, 64).toString('hex');
  return { salt: useSalt, hash };
}

function verifyPassword(password, salt, hash) {
  const test = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(test, 'hex');
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function freshDb() {
  const demoCreds = hashPassword(seed.DEMO_USER.password);
  const now = Date.now();
  const demoUserId = 'usr_demo';
  return {
    meta: { createdAt: now, version: 2 },
    users: [
      {
        id: demoUserId,
        name: seed.DEMO_USER.name,
        email: seed.DEMO_USER.email.toLowerCase(),
        plan: seed.DEMO_USER.plan,
        settings: { ...seed.DEFAULT_SETTINGS },
        salt: demoCreds.salt,
        hash: demoCreds.hash,
        isDemo: true,
        createdAt: now
      }
    ],
    protocols: {
      [demoUserId]: seed.DEMO_PROTOCOL.map((p) => ({
        suppId: p.suppId,
        pct: p.pct,
        frequency: p.frequency || 'daily',
        addedAt: now,
        updatedAt: now
      }))
    },
    orders: [],
    messages: []
  };
}

/**
 * Reference data always comes straight from seed.js (single source of truth),
 * so catalogue/retailer updates apply to existing installs. Only user data
 * (accounts, protocols, orders, messages) lives in db.json.
 */
function normalize() {
  db.users.forEach((u) => {
    if (!u.settings) u.settings = { ...seed.DEFAULT_SETTINGS };
    if (!u.settings.restockMode) u.settings.restockMode = 'approve';
    if (!u.settings.alertDays) u.settings.alertDays = 7;
  });
  Object.keys(db.protocols || {}).forEach((uid) => {
    db.protocols[uid] = db.protocols[uid]
      .filter((p) => getSupplement(p.suppId)) // drop items removed from catalogue
      .map((p) => ({ frequency: 'daily', ...p }));
  });
}

function ensureLoaded() {
  if (db) return db;
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) {
    try {
      db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      if (!db.users) throw new Error('missing users');
    } catch (e) {
      console.error('[store] db.json was corrupt, rebuilding from seed:', e.message);
      db = freshDb();
    }
  } else {
    db = freshDb();
  }
  normalize();
  persist();
  return db;
}

function persist() {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE); // atomic on same filesystem
}

function reset() {
  db = freshDb();
  normalize();
  persist();
  return db;
}

/* ---------------- Reference data (from seed) ---------------- */

function getRetailers() { return seed.RETAILERS; }
function getCatalogue() { return seed.SUPPLEMENTS; }
function getCategories() { return seed.CATEGORIES; }
function getGoals() { return seed.GOALS; }
function getFrequencies() { return seed.FREQUENCIES; }
function getLibrary() { return seed.LIBRARY; }
function getCoaches() { return seed.COACHES; }
function getTestimonials() { return seed.TESTIMONIALS; }
function getSupplement(id) { return seed.SUPPLEMENTS.find((s) => s.id === id) || null; }
function getRetailer(key) { return seed.RETAILERS.find((r) => r.key === key) || null; }

/* ---------------- Frequency maths ---------------- */

function freqFactor(frequency) {
  const f = seed.FREQUENCIES.find((x) => x.key === frequency);
  return f ? f.factor : 1;
}
function freqLabel(frequency) {
  const f = seed.FREQUENCIES.find((x) => x.key === frequency);
  return f ? f.label : 'Daily';
}
// Effective doses consumed per calendar day, given the schedule.
function effectiveDaily(supp, frequency) {
  return supp.daily * freqFactor(frequency);
}
function daysLeftFor(item) {
  const s = getSupplement(item.suppId);
  if (!s) return 0;
  const perDay = effectiveDaily(s, item.frequency);
  if (perDay <= 0) return 0;
  return Math.max(0, Math.round((s.servings * item.pct) / perDay));
}

/* ---------------- Users ---------------- */

function findUserByEmail(email) {
  return ensureLoaded().users.find((u) => u.email === String(email).toLowerCase()) || null;
}
function findUserById(id) {
  return ensureLoaded().users.find((u) => u.id === id) || null;
}

function createUser({ name, email, password, plan }) {
  ensureLoaded();
  const creds = hashPassword(password);
  const user = {
    id: 'usr_' + crypto.randomBytes(8).toString('hex'),
    name: name.trim(),
    email: email.toLowerCase().trim(),
    plan: plan || 'free',
    settings: { ...seed.DEFAULT_SETTINGS },
    salt: creds.salt,
    hash: creds.hash,
    isDemo: false,
    createdAt: Date.now()
  };
  db.users.push(user);
  db.protocols[user.id] = [];
  persist();
  return user;
}

function setUserPlan(userId, plan) {
  const u = findUserById(userId);
  if (!u) return null;
  u.plan = plan;
  persist();
  return u;
}

function setUserSettings(userId, patch) {
  const u = findUserById(userId);
  if (!u) return null;
  u.settings = { ...u.settings, ...patch };
  persist();
  return u;
}

function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id, name: u.name, email: u.email, plan: u.plan,
    settings: u.settings || { ...seed.DEFAULT_SETTINGS },
    isDemo: !!u.isDemo, createdAt: u.createdAt
  };
}

/* ---------------- Protocol (per-user tracked supplements) ---------------- */

function getProtocol(userId) {
  ensureLoaded();
  return db.protocols[userId] || [];
}

function addToProtocol(userId, suppId, frequency) {
  ensureLoaded();
  if (!getSupplement(suppId)) return { error: 'unknown_supplement' };
  if (!db.protocols[userId]) db.protocols[userId] = [];
  if (db.protocols[userId].some((p) => p.suppId === suppId)) {
    return { error: 'already_added' };
  }
  const now = Date.now();
  db.protocols[userId].push({
    suppId, pct: 1,
    frequency: seed.FREQUENCIES.some((f) => f.key === frequency) ? frequency : 'daily',
    addedAt: now, updatedAt: now
  });
  persist();
  return { ok: true };
}

function removeFromProtocol(userId, suppId) {
  ensureLoaded();
  if (!db.protocols[userId]) return { error: 'not_found' };
  const before = db.protocols[userId].length;
  db.protocols[userId] = db.protocols[userId].filter((p) => p.suppId !== suppId);
  if (db.protocols[userId].length === before) return { error: 'not_found' };
  persist();
  return { ok: true };
}

function setFrequency(userId, suppId, frequency) {
  ensureLoaded();
  if (!seed.FREQUENCIES.some((f) => f.key === frequency)) return { error: 'invalid_frequency' };
  const item = (db.protocols[userId] || []).find((p) => p.suppId === suppId);
  if (!item) return { error: 'not_in_protocol' };
  item.frequency = frequency;
  item.updatedAt = Date.now();
  persist();
  return { ok: true };
}

function addStack(userId, libraryId) {
  ensureLoaded();
  const proto = getLibrary().find((l) => l.id === libraryId);
  if (!proto) return { error: 'unknown_protocol' };
  if (!db.protocols[userId]) db.protocols[userId] = [];
  let added = 0;
  const now = Date.now();
  proto.supps.forEach((suppId) => {
    if (!db.protocols[userId].some((p) => p.suppId === suppId) && getSupplement(suppId)) {
      db.protocols[userId].push({
        suppId, pct: 1,
        frequency: (proto.freq && proto.freq[suppId]) || 'daily',
        addedAt: now, updatedAt: now
      });
      added++;
    }
  });
  persist();
  return { ok: true, added, total: proto.supps.length, name: proto.name };
}

/* ---------------- Pricing & the smart restock engine ---------------- */

function cheapestRetailer(supp) {
  let best = null;
  getRetailers().forEach((r) => {
    const p = supp.prices[r.key];
    if (p != null && (best === null || p < best.price)) {
      best = { key: r.key, name: r.name, mark: r.mark, price: p };
    }
  });
  return best;
}

// Delivered cost of a single item at one retailer (price + shipping if under threshold).
function deliveredAt(supp, retailer) {
  const price = supp.prices[retailer.key];
  if (price == null) return null;
  const shipping = price >= retailer.freeShipOver ? 0 : retailer.shipping;
  return { price, shipping, total: +(price + shipping).toFixed(2) };
}

// Cheapest delivered total for a single item across all retailers.
function bestDelivered(supp) {
  let best = null;
  getRetailers().forEach((r) => {
    const d = deliveredAt(supp, r);
    if (d && (best === null || d.total < best.total)) best = { retailer: r, ...d };
  });
  return best;
}

/**
 * Quote a restock for one supplement:
 *  - delivered totals (incl. shipping) per retailer, sorted cheapest first
 *  - a bundle suggestion: "Store B is cheaper if you add one more item
 *    for free shipping" — compares buying both items together vs each at
 *    its own cheapest delivered price.
 */
function quote(userId, suppId) {
  ensureLoaded();
  const supp = getSupplement(suppId);
  if (!supp) return { error: 'unknown_supplement' };

  const options = getRetailers()
    .map((r) => {
      const d = deliveredAt(supp, r);
      return d && {
        key: r.key, name: r.name, mark: r.mark, url: r.url,
        itemPrice: d.price, shipping: d.shipping, total: d.total,
        freeShipOver: r.freeShipOver
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.total - b.total);

  // Bundle: look at the user's other tracked items that are also running down.
  const items = (db.protocols[userId] || []).filter((p) => p.suppId !== suppId);
  const candidates = items
    .map((p) => ({ item: p, supp: getSupplement(p.suppId), daysLeft: daysLeftFor(p) }))
    .filter((c) => c.supp && c.daysLeft <= 30)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  let bundle = null;
  candidates.forEach((c) => {
    getRetailers().forEach((r) => {
      const pX = supp.prices[r.key];
      const pY = c.supp.prices[r.key];
      if (pX == null || pY == null) return;
      const subtotal = pX + pY;
      const shipping = subtotal >= r.freeShipOver ? 0 : r.shipping;
      const bundleTotal = +(subtotal + shipping).toFixed(2);
      const separateTotal = +(bestDelivered(supp).total + bestDelivered(c.supp).total).toFixed(2);
      const savings = +(separateTotal - bundleTotal).toFixed(2);
      if (savings > 0.5 && (!bundle || savings > bundle.savings)) {
        bundle = {
          retailer: { key: r.key, name: r.name, mark: r.mark },
          add: { suppId: c.supp.id, name: c.supp.name, icon: c.supp.icon, price: pY, daysLeft: c.daysLeft },
          itemPrice: pX, subtotal: +subtotal.toFixed(2), shipping,
          bundleTotal, separateTotal, savings,
          freeShipping: shipping === 0
        };
      }
    });
  });

  return { suppId, options, best: options[0] || null, bundle };
}

function reorder(userId, suppId, retailerKey, bundleWith) {
  ensureLoaded();
  const item = (db.protocols[userId] || []).find((p) => p.suppId === suppId);
  if (!item) return { error: 'not_in_protocol' };
  const supp = getSupplement(suppId);
  const retailer = getRetailer(retailerKey) || getRetailer(cheapestRetailer(supp).key);

  const orders = [];
  const placeOrder = (protoItem, s) => {
    protoItem.pct = 1; // topped up
    protoItem.updatedAt = Date.now();
    const order = {
      id: 'ord_' + crypto.randomBytes(6).toString('hex'),
      userId,
      suppId: s.id,
      suppName: s.name,
      retailerKey: retailer.key,
      retailerName: retailer.name,
      price: s.prices[retailer.key],
      auto: false,
      createdAt: Date.now()
    };
    db.orders.push(order);
    orders.push(order);
  };

  placeOrder(item, supp);

  // Optional bundle item (the free-shipping suggestion).
  if (bundleWith) {
    const other = (db.protocols[userId] || []).find((p) => p.suppId === bundleWith);
    const otherSupp = getSupplement(bundleWith);
    if (other && otherSupp && otherSupp.prices[retailer.key] != null) {
      placeOrder(other, otherSupp);
    }
  }

  persist();
  return { ok: true, orders };
}

/**
 * Auto-restock: when the user has opted in, any item at/below the alert
 * threshold is reordered automatically at the best delivered price.
 * Returns the orders placed (may be empty).
 */
function autoRestock(userId) {
  ensureLoaded();
  const user = findUserById(userId);
  if (!user || (user.settings || {}).restockMode !== 'auto') return [];
  const threshold = (user.settings && user.settings.alertDays) || 7;
  const placed = [];
  (db.protocols[userId] || []).forEach((item) => {
    if (daysLeftFor(item) > threshold) return;
    const supp = getSupplement(item.suppId);
    const best = bestDelivered(supp);
    if (!best) return;
    item.pct = 1;
    item.updatedAt = Date.now();
    const order = {
      id: 'ord_' + crypto.randomBytes(6).toString('hex'),
      userId,
      suppId: supp.id,
      suppName: supp.name,
      retailerKey: best.retailer.key,
      retailerName: best.retailer.name,
      price: best.price,
      auto: true,
      createdAt: Date.now()
    };
    db.orders.push(order);
    placed.push(order);
  });
  if (placed.length) persist();
  return placed;
}

function getOrders(userId) {
  ensureLoaded();
  return db.orders.filter((o) => o.userId === userId).sort((a, b) => b.createdAt - a.createdAt);
}

// Restore the demo account to its pristine seeded state.
function resetDemoProtocol(userId) {
  ensureLoaded();
  const now = Date.now();
  db.protocols[userId] = seed.DEMO_PROTOCOL.map((p) => ({
    suppId: p.suppId, pct: p.pct, frequency: p.frequency || 'daily', addedAt: now, updatedAt: now
  }));
  db.orders = db.orders.filter((o) => o.userId !== userId);
  const u = findUserById(userId);
  if (u) u.settings = { ...seed.DEFAULT_SETTINGS };
  persist();
  return { ok: true };
}

/* ---------------- Library cost ranges ---------------- */

// Monthly cost range for a library entry: min uses each item's cheapest
// retailer, max its most expensive — "Total monthly cost: $82–$140
// depending on store."
function libraryCostRange(entry) {
  let min = 0, max = 0;
  entry.supps.forEach((suppId) => {
    const s = getSupplement(suppId);
    if (!s) return;
    const perDay = effectiveDaily(s, (entry.freq && entry.freq[suppId]) || 'daily');
    const packsPerMonth = (30 * perDay) / s.servings;
    const prices = Object.values(s.prices);
    min += Math.min(...prices) * packsPerMonth;
    max += Math.max(...prices) * packsPerMonth;
  });
  return { min: Math.round(min), max: Math.round(max) };
}

/* ---------------- Messages (contact form) ---------------- */

function addMessage({ name, email, message }) {
  ensureLoaded();
  const m = {
    id: 'msg_' + crypto.randomBytes(6).toString('hex'),
    name, email, message, createdAt: Date.now()
  };
  db.messages.push(m);
  persist();
  return m;
}

module.exports = {
  ensureLoaded, reset, persist,
  hashPassword, verifyPassword,
  getRetailers, getCatalogue, getCategories, getGoals, getFrequencies,
  getLibrary, getCoaches, getTestimonials, getSupplement, getRetailer,
  freqFactor, freqLabel, effectiveDaily, daysLeftFor,
  findUserByEmail, findUserById, createUser, setUserPlan, setUserSettings, publicUser,
  getProtocol, addToProtocol, removeFromProtocol, setFrequency, addStack,
  cheapestRetailer, deliveredAt, bestDelivered, quote, reorder, autoRestock,
  getOrders, resetDemoProtocol, libraryCostRange, addMessage
};
