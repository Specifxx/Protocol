/* PROTOCOL — contact form */
(function () {
  'use strict';
  const P = window.Protocol;
  const $ = (s) => document.querySelector(s);
  function init() {
    const form = $('#contactForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('#formError'), ok = $('#formSuccess'), btn = $('#submitBtn');
      err.classList.remove('show'); ok.classList.remove('show');
      const name = $('#name').value.trim();
      const email = $('#email').value.trim();
      const message = $('#message').value.trim();
      if (name.length < 2 || !email || message.length < 5) {
        err.textContent = 'Please fill in all fields.'; err.classList.add('show'); return;
      }
      btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
      try {
        const data = await P.api('/api/contact', { method: 'POST', body: { name, email, message } });
        ok.textContent = data.message || "Thanks — we'll be in touch shortly."; ok.classList.add('show');
        form.reset();
      } catch (ex) {
        err.textContent = ex.message || 'Could not send your message.'; err.classList.add('show');
      }
      btn.disabled = false; btn.innerHTML = 'Send message';
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
