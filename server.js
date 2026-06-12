'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const store = require('./src/store');
const auth = require('./src/auth');
const { handleApi } = require('./src/api');

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');

// Allow `node server.js --reset` to rebuild the database from seed.
if (process.argv.includes('--reset')) {
  store.reset();
  console.log('[protocol] database reset from seed.');
}
store.ensureLoaded();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.map': 'application/json'
};

// Clean URL -> file map for top-level pages.
const PAGES = {
  '/': 'index.html',
  '/login': 'login.html',
  '/signup': 'signup.html',
  '/app': 'app.html',
  '/dashboard': 'app.html',
  '/library': 'library.html',
  '/supplements': 'supplements.html',
  '/coaches': 'coaches.html',
  '/pricing': 'pricing.html',
  '/partners': 'partners.html',
  '/about': 'about.html',
  '/contact': 'contact.html'
};

// Pages that require a logged-in session.
const PROTECTED = new Set(['/app', '/dashboard']);

function safeJoin(base, target) {
  const resolved = path.normalize(path.join(base, target));
  if (!resolved.startsWith(base)) return null; // path traversal guard
  return resolved;
}

function serveFile(res, filePath, { cache = false } = {}) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      send404(res);
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream' };
    if (cache) headers['Cache-Control'] = 'public, max-age=3600';
    else headers['Cache-Control'] = 'no-cache';
    res.writeHead(200, headers);
    res.end(data);
  });
}

function send404(res) {
  const file = path.join(PUBLIC_DIR, '404.html');
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(data);
  });
}

function redirect(res, location) {
  res.writeHead(302, { Location: location });
  res.end();
}

const server = http.createServer(async (req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, `http://${req.headers.host || 'localhost'}`).pathname);
  } catch (e) {
    pathname = req.url.split('?')[0];
  }

  // ---- API ----
  if (pathname.startsWith('/api/')) {
    try {
      await handleApi(req, res, pathname);
    } catch (err) {
      console.error('[api error]', err);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'server_error', message: 'Something went wrong.' }));
      }
    }
    return;
  }

  // ---- Favicon (browsers request /favicon.ico automatically) ----
  if (pathname === '/favicon.ico' || pathname === '/favicon.svg') {
    return serveFile(res, path.join(PUBLIC_DIR, 'favicon.svg'), { cache: true });
  }

  // ---- Clean-URL pages ----
  if (Object.prototype.hasOwnProperty.call(PAGES, pathname)) {
    if (PROTECTED.has(pathname) && !auth.getSessionUser(req)) {
      return redirect(res, '/login?next=' + encodeURIComponent(pathname));
    }
    return serveFile(res, path.join(PUBLIC_DIR, PAGES[pathname]));
  }

  // ---- Static assets ----
  const assetPath = safeJoin(PUBLIC_DIR, pathname);
  if (assetPath && fs.existsSync(assetPath) && fs.statSync(assetPath).isFile()) {
    const isAsset = /\.(css|js|svg|ico|png|woff2|map)$/.test(assetPath);
    return serveFile(res, assetPath, { cache: isAsset });
  }

  // ---- Fallback ----
  send404(res);
});

server.listen(PORT, HOST, () => {
  console.log('');
  console.log('  ┌──────────────────────────────────────────────┐');
  console.log('  │   Protocol  ·  beta demo                      │');
  console.log('  │   Your protocol. Perfected.                   │');
  console.log('  └──────────────────────────────────────────────┘');
  console.log('');
  console.log(`  ▸ Running at   http://localhost:${PORT}`);
  console.log('  ▸ Demo login   demo@protocol.health  /  protocol');
  console.log('  ▸ Or click "Try the live demo" on the sign-in page.');
  console.log('');
});
