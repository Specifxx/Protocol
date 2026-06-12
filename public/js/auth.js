/* =========================================================
   PROTOCOL — login / signup form handling
   ========================================================= */
(function () {
  'use strict';
  const P = window.Protocol;
  const $ = (s) => document.querySelector(s);

  function nextUrl() {
    const params = new URLSearchParams(window.location.search);
    const next = params.get('next');
    // only allow same-site relative paths
    return next && next.startsWith('/') ? next : '/app';
  }

  function showError(msg) {
    const box = $('#formError');
    if (!box) return;
    box.textContent = msg;
    box.classList.add('show');
  }
  function clearError() {
    const box = $('#formError');
    if (box) box.classList.remove('show');
  }
  function setLoading(btn, on, label) {
    btn.disabled = on;
    btn.innerHTML = on ? '<span class="spinner"></span>' : label;
  }

  async function doDemo(btn) {
    clearError();
    setLoading(btn, true, '');
    try {
      await P.api('/api/auth/demo', { method: 'POST' });
      window.location.href = '/app';
    } catch (e) {
      showError('Could not start the demo. Please try again.');
      setLoading(btn, false, '▸ Try the live demo');
    }
  }

  function initLogin() {
    const form = $('#loginForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearError();
      const btn = $('#submitBtn');
      const email = $('#email').value.trim();
      const password = $('#password').value;
      if (!email || !password) { showError('Please enter your email and password.'); return; }
      setLoading(btn, true, '');
      try {
        await P.api('/api/auth/login', { method: 'POST', body: { email, password } });
        window.location.href = nextUrl();
      } catch (err) {
        showError(err.message || 'Sign in failed.');
        setLoading(btn, false, 'Sign in');
      }
    });
  }

  function initSignup() {
    const form = $('#signupForm');
    if (!form) return;
    // preselect plan from ?plan=
    const plan = new URLSearchParams(window.location.search).get('plan');
    if (plan) {
      const radio = document.querySelector('input[name="plan"][value="' + plan + '"]');
      if (radio) radio.checked = true;
    }
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearError();
      const btn = $('#submitBtn');
      const name = $('#name').value.trim();
      const email = $('#email').value.trim();
      const password = $('#password').value;
      const planVal = (document.querySelector('input[name="plan"]:checked') || {}).value || 'free';
      if (name.length < 2) { showError('Please enter your name.'); return; }
      if (!email) { showError('Please enter your email.'); return; }
      if (password.length < 6) { showError('Password must be at least 6 characters.'); return; }
      setLoading(btn, true, '');
      try {
        await P.api('/api/auth/signup', { method: 'POST', body: { name, email, password, plan: planVal } });
        window.location.href = '/app';
      } catch (err) {
        showError(err.message || 'Could not create your account.');
        setLoading(btn, false, 'Create my protocol');
      }
    });
  }

  function init() {
    initLogin();
    initSignup();
    const demoBtn = $('#demoBtn');
    if (demoBtn) demoBtn.addEventListener('click', () => doDemo(demoBtn));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
