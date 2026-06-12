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
  // constant-time comparison
  const a = Buffer.from(test, 'hex');
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function freshDb() {
  const demoCreds = hashPassword(seed.DEMO_USER.password);
  const now = Date.now();
  const demoUserId = 'usr_demo';
  return {
    meta: { createdAt: now, version: 1 },
    retailers: seed.RETAILERS,
    supplements: seed.SUPPLEMENTS,
    categories: seed.CATEGORIES,
    library: seed.LIBRARY,
    coaches: seed.COACHES,
    testimonials: seed.TESTIMONIALS,
    users: [
      {
        id: demoUserId,
        name: seed.DEMO_USER.name,
        email: seed.DEMO_USER.email.toLowerCase(),
        plan: seed.DEMO_USER.plan,
        salt: demoCreds.salt,
        hash: demoCreds.hash,
        isDemo: true,
        createdAt: now
      }
    ],
    // protocol items keyed by userId
    protocols: {
      [demoUserId]: seed.DEMO_PROTOCOL.map((p) => ({
        suppId: p.suppId,
        pct: p.pct,
        addedAt: now,
        updatedAt: now
      }))
    },
    orders: [],
    messages: []
  };
}

function ensureLoaded() {
  if (db) return db;
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) {
    try {
      db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    } catch (e) {
      console.error('[store] db.json was corrupt, rebuilding from seed:', e.message);
      db = freshDb();
      persist();
    }
  } else {
    db = freshDb();
    persist();
  }
  return db;
}

function persist() {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE); // atomic on same filesystem
}

function reset() {
  db = freshDb();
  persist();
  return db;
}

/* ---------------- Read helpers (reference data) ---------------- */

function getRetailers() { return ensureLoaded().retailers; }
function getCatalogue() { return ensureLoaded().supplements; }
function getCategories() { return ensureLoaded().categories; }
function getLibrary() { return ensureLoaded().library; }
function getCoaches() { return ensureLoaded().coaches; }
function getTestimonials() { return ensureLoaded().testimonials; }
function getSupplement(id) { return getCatalogue().find((s) => s.id === id) || null; }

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

function publicUser(u) {
  if (!u) return null;
  return { id: u.id, name: u.name, email: u.email, plan: u.plan, isDemo: !!u.isDemo, createdAt: u.createdAt };
}

/* ---------------- Protocol (per-user tracked supplements) ---------------- */

function getProtocol(userId) {
  ensureLoaded();
  return db.protocols[userId] || [];
}

function addToProtocol(userId, suppId) {
  ensureLoaded();
  if (!getSupplement(suppId)) return { error: 'unknown_supplement' };
  if (!db.protocols[userId]) db.protocols[userId] = [];
  if (db.protocols[userId].some((p) => p.suppId === suppId)) {
    return { error: 'already_added' };
  }
  const now = Date.now();
  db.protocols[userId].push({ suppId, pct: 1, addedAt: now, updatedAt: now });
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

function addStack(userId, libraryId) {
  ensureLoaded();
  const proto = getLibrary().find((l) => l.id === libraryId);
  if (!proto) return { error: 'unknown_protocol' };
  if (!db.protocols[userId]) db.protocols[userId] = [];
  let added = 0;
  const now = Date.now();
  proto.supps.forEach((suppId) => {
    if (!db.protocols[userId].some((p) => p.suppId === suppId) && getSupplement(suppId)) {
      db.protocols[userId].push({ suppId, pct: 1, addedAt: now, updatedAt: now });
      added++;
    }
  });
  persist();
  return { ok: true, added, total: proto.supps.length, name: proto.name };
}

function reorder(userId, suppId, retailerKey) {
  ensureLoaded();
  const item = (db.protocols[userId] || []).find((p) => p.suppId === suppId);
  if (!item) return { error: 'not_in_protocol' };
  const supp = getSupplement(suppId);
  const retailer = getRetailers().find((r) => r.key === retailerKey) || cheapestRetailer(supp);
  const price = supp.prices[retailer.key];
  item.pct = 1; // topped up
  item.updatedAt = Date.now();
  const order = {
    id: 'ord_' + crypto.randomBytes(6).toString('hex'),
    userId,
    suppId,
    suppName: supp.name,
    retailerKey: retailer.key,
    retailerName: retailer.name,
    price,
    createdAt: Date.now()
  };
  db.orders.push(order);
  persist();
  return { ok: true, order };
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
    suppId: p.suppId, pct: p.pct, addedAt: now, updatedAt: now
  }));
  db.orders = db.orders.filter((o) => o.userId !== userId);
  persist();
  return { ok: true };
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

/* ---------------- Pricing helpers ---------------- */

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

module.exports = {
  ensureLoaded, reset, persist,
  hashPassword, verifyPassword,
  getRetailers, getCatalogue, getCategories, getLibrary, getCoaches, getTestimonials, getSupplement,
  findUserByEmail, findUserById, createUser, setUserPlan, publicUser,
  getProtocol, addToProtocol, removeFromProtocol, addStack, reorder, getOrders, resetDemoProtocol,
  addMessage, cheapestRetailer
};
