/* PROTOCOL — pricing page: choose a plan */
(function () {
  'use strict';
  const P = window.Protocol;
  function init(user) {
    document.querySelectorAll('[data-plan]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const plan = btn.dataset.plan;
        if (!user) { window.location.href = '/signup?plan=' + plan; return; }
        const original = btn.innerHTML;
        btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
        try {
          await P.api('/api/auth/plan', { method: 'POST', body: { plan } });
          const label = { free: 'Free', pro: 'Protocol Pro', coach: 'Protocol Coach' }[plan];
          P.toast('Plan updated', "You're now on " + label, '✓');
          setTimeout(() => { window.location.href = '/app'; }, 700);
        } catch (e) {
          P.toast('Could not update plan', e.message, '⚠', true);
          btn.disabled = false; btn.innerHTML = original;
        }
      });
    });
  }
  P.onReady(init);
})();
