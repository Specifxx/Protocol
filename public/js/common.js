/* =========================================================
   PROTOCOL — shared client runtime (loaded on every page)
   Exposes window.Protocol with api(), toast(), auth state,
   and injects the shared navbar + footer.
   ========================================================= */
(function () {
  'use strict';

  const NAV_LINKS = [
    { href: '/app', label: 'Dashboard', auth: true },
    { href: '/library', label: 'The Library', key: 'library' },
    { href: '/supplements', label: 'Supplements', key: 'supplements' },
    { href: '/coaches', label: 'Coaches', key: 'coaches' },
    { href: '/pricing', label: 'Pricing', key: 'pricing' },
    { href: '/partners', label: 'Partners', key: 'partners' }
  ];

  /* ---------- API client ---------- */
  async function api(path, opts = {}) {
    const res = await fetch(path, {
      method: opts.method || 'GET',
      headers: opts.body ? { 'Content-Type': 'application/json' } : {},
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      credentials: 'same-origin'
    });
    let data = {};
    try { data = await res.json(); } catch (e) { /* no body */ }
    if (!res.ok) {
      const err = new Error(data.message || 'Request failed');
      err.status = res.status;
      err.code = data.error;
      err.data = data;
      throw err;
    }
    return data;
  }

  /* ---------- Helpers ---------- */
  function initials(name) {
    if (!name) return '·';
    const parts = name.trim().split(/\s+/);
    return ((parts[0][0] || '') + (parts[1] ? parts[1][0] : '')).toUpperCase();
  }
  function fmt(n) { return '$' + Number(n).toFixed(2); }
  function el(html) {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ---------- Toast ---------- */
  function ensureToastWrap() {
    let w = document.getElementById('toastWrap');
    if (!w) { w = el('<div class="toast-wrap" id="toastWrap"></div>'); document.body.appendChild(w); }
    return w;
  }
  function toast(title, sub, icon, isErr) {
    const wrap = ensureToastWrap();
    const t = el(
      '<div class="toast' + (isErr ? ' err' : '') + '">' +
        '<div class="ti">' + (icon || (isErr ? '⚠' : '✓')) + '</div>' +
        '<div class="tt"><b>' + esc(title) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</div>' +
      '</div>'
    );
    wrap.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 350); }, 2800);
  }

  /* ---------- Nav ---------- */
  function buildNav(user) {
    const page = document.body.dataset.page || '';
    const links = NAV_LINKS
      .filter((l) => !l.auth || user)
      .map((l) => {
        const active = l.key && l.key === page ? ' class="active"' : (l.href === '/app' && page === 'app' ? ' class="active"' : '');
        return '<a href="' + l.href + '"' + active + '>' + l.label + '</a>';
      });

    let cta;
    if (user) {
      links.push('<a href="#" data-action="logout">Sign out</a>');
      cta =
        '<div class="nav-user"><span class="nav-avatar" title="' + esc(user.name) + '">' + initials(user.name) + '</span></div>' +
        '<a class="btn btn-primary btn-sm" href="/app">Dashboard</a>';
    } else {
      cta =
        '<a class="btn btn-ghost btn-sm hide-sm" href="/login">Sign in</a>' +
        '<a class="btn btn-primary btn-sm" href="/signup">Start Your Protocol</a>';
    }

    const nav = el(
      '<header class="nav" id="siteNav">' +
        '<div class="container nav-inner">' +
          '<a href="/" class="logo">Protocol<span class="logo-dot"></span></a>' +
          '<nav class="nav-links" id="navLinks">' + links.join('') + '</nav>' +
          '<div class="nav-cta">' + cta +
            '<button class="nav-toggle" id="navToggle" aria-label="Menu">☰</button>' +
          '</div>' +
        '</div>' +
      '</header>'
    );

    const mount = document.getElementById('site-nav');
    if (mount) mount.replaceWith(nav);
    else document.body.insertBefore(nav, document.body.firstChild);

    // behaviour
    const solid = document.body.dataset.nav === 'solid';
    const onScroll = () => nav.classList.toggle('scrolled', solid || window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const toggle = nav.querySelector('#navToggle');
    const navLinks = nav.querySelector('#navLinks');
    toggle.addEventListener('click', () => navLinks.classList.toggle('open'));
    navLinks.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => navLinks.classList.remove('open')));

    nav.querySelectorAll('[data-action="logout"]').forEach((a) => {
      a.addEventListener('click', async (e) => {
        e.preventDefault();
        try { await api('/api/auth/logout', { method: 'POST' }); } catch (_) {}
        window.location.href = '/';
      });
    });
  }

  /* ---------- Footer ---------- */
  function buildFooter() {
    const footer = el(
      '<footer class="footer">' +
        '<div class="container">' +
          '<div class="footer-top">' +
            '<div class="footer-brand">' +
              '<div class="logo">Protocol<span class="logo-dot"></span></div>' +
              '<p class="footer-tag">Your stack. Your system. Your Protocol.</p>' +
            '</div>' +
            '<nav class="footer-links">' +
              '<a href="/about">About</a>' +
              '<a href="/library">The Library</a>' +
              '<a href="/pricing">Pricing</a>' +
              '<a href="/coaches">Coaches</a>' +
              '<a href="/partners">Partners</a>' +
              '<a href="/contact">Contact</a>' +
            '</nav>' +
          '</div>' +
          '<div class="footer-bottom">' +
            '<p class="footer-disclaimer">Protocol may earn commissions from retailer links at no extra cost to you.</p>' +
            '<p class="footer-copy">© 2025 Protocol Health Pty Ltd</p>' +
          '</div>' +
        '</div>' +
      '</footer>'
    );
    const mount = document.getElementById('site-footer');
    if (mount) mount.replaceWith(footer);
    else document.body.appendChild(footer);
  }

  /* ---------- Reveal on scroll ---------- */
  function initReveal(root) {
    const els = Array.from((root || document).querySelectorAll('.reveal:not(.in)'));
    if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    els.forEach((e) => io.observe(e));
  }

  /* ---------- Backgrounds + favicon ---------- */
  function ensureBackgrounds() {
    if (!document.querySelector('.bg-aurora')) {
      document.body.insertBefore(el('<div class="bg-aurora"></div>'), document.body.firstChild);
      document.body.insertBefore(el('<div class="bg-grid"></div>'), document.body.firstChild);
    }
    if (!document.querySelector('link[rel="icon"]')) {
      const link = document.createElement('link');
      link.rel = 'icon';
      link.type = 'image/svg+xml';
      link.href = '/favicon.svg';
      document.head.appendChild(link);
    }
  }

  /* ---------- Boot ---------- */
  let CURRENT_USER = null;
  async function boot() {
    ensureBackgrounds();
    try {
      const data = await api('/api/auth/me');
      CURRENT_USER = data.user;
    } catch (e) { CURRENT_USER = null; }
    buildNav(CURRENT_USER);
    buildFooter();
    initReveal();
    document.dispatchEvent(new CustomEvent('protocol:ready', { detail: { user: CURRENT_USER } }));
  }

  window.Protocol = {
    api, toast, initReveal, initials, fmt, el, esc,
    get user() { return CURRENT_USER; },
    onReady(cb) {
      if (CURRENT_USER !== null || document.readyState === 'complete') {
        // boot may already have run; still attach for safety
      }
      document.addEventListener('protocol:ready', (e) => cb(e.detail.user));
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
