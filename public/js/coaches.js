/* PROTOCOL — coaches page */
(function () {
  'use strict';
  const P = window.Protocol;
  async function load() {
    const grid = document.getElementById('coachGrid');
    let coaches = [];
    try { coaches = (await P.api('/api/coaches')).coaches; }
    catch (e) { grid.innerHTML = '<div class="db-empty">Could not load coaches.</div>'; return; }
    grid.innerHTML = '';
    coaches.forEach((c, i) => {
      grid.appendChild(P.el(
        '<div class="coach-card reveal d' + ((i % 3) + 1) + '">' +
          '<div class="coach-top"><div class="coach-avatar">' + c.initials + '</div><div><div class="coach-name">' + P.esc(c.name) + '</div><div class="coach-cred">' + P.esc(c.credential) + '</div></div></div>' +
          '<div class="coach-spec"><span class="lab">Speciality</span><span>' + P.esc(c.speciality) + '</span></div>' +
          '<p class="coach-quote">"' + P.esc(c.quote) + '"</p>' +
          '<p class="coach-bio">' + P.esc(c.bio) + '</p>' +
        '</div>'
      ));
    });
    P.initReveal(grid);
  }
  P.onReady(load);
})();
