'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const store = require('./store');

const DATA_DIR = path.join(__dirname, '..', 'data');
const SECRET_FILE = path.join(DATA_DIR, '.session_secret');
const COOKIE_NAME = 'protocol_sid';
const MAX_AGE_DAYS = 30;

/** Persisted signing secret so sessions survive server restarts. */
function getSecret() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(SECRET_FILE)) return fs.readFileSync(SECRET_FILE, 'utf8');
  const secret = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(SECRET_FILE, secret, { mode: 0o600 });
  return secret;
}
const SECRET = getSecret();

function sign(payload) {
  return crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
}

/** token = base64url(json).signature  — a minimal stateless session token. */
function createToken(userId) {
  const body = { uid: userId, exp: Date.now() + MAX_AGE_DAYS * 86400 * 1000 };
  const payload = Buffer.from(JSON.stringify(body)).toString('base64url');
  return payload + '.' + sign(payload);
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || token.indexOf('.') === -1) return null;
  const [payload, sig] = token.split('.');
  const expected = sign(payload);
  // constant-time compare
  const a = Buffer.from(sig || '');
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const body = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!body.exp || body.exp < Date.now()) return null;
    return body.uid;
  } catch (e) {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie;
  const out = {};
  if (!header) return out;
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  });
  return out;
}

function setSessionCookie(res, userId) {
  const token = createToken(userId);
  const maxAge = MAX_AGE_DAYS * 86400;
  res.setHeader('Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${maxAge}; SameSite=Lax`);
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`);
}

/** Resolve the authenticated user for a request, or null. */
function getSessionUser(req) {
  const cookies = parseCookies(req);
  const uid = verifyToken(cookies[COOKIE_NAME]);
  if (!uid) return null;
  return store.findUserById(uid);
}

module.exports = {
  COOKIE_NAME,
  createToken, verifyToken,
  parseCookies, setSessionCookie, clearSessionCookie, getSessionUser
};
