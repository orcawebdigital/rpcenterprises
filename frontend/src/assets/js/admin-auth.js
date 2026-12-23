(function () {
  const API = window.RPC_CONFIG.API_BASE, f = document.getElementById('f'), err = document.getElementById('err'), b = document.getElementById('b');
  const page = location.pathname.split('/').pop();
  if (page === 'login.html' && localStorage.getItem('rpc_admin_token')) location.replace('/admin/index.html');
  const show = (m, ok) => { err.className = 'alert ' + (ok ? 'ok' : 'err'); err.textContent = m; err.hidden = false; };
  async function post(path, body) {
    const r = await fetch(API + '/admin/auth/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    if (!r) throw new Error('Could not reach the server. It may be waking up, try again in a few seconds.');
    const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Something went wrong'); return d;
  }
  f.addEventListener('submit', async e => {
    e.preventDefault(); err.hidden = true; b.disabled = true; const t = b.textContent; b.textContent = 'Please wait…';
    try {
      const v = id => (document.getElementById(id) || {}).value;
      if (page === 'login.html') { const d = await post('login', { email: v('email'), password: v('pw') }); localStorage.setItem('rpc_admin_token', d.token); location.href = '/admin/index.html'; return; }
      if (page === 'forgot.html') { const d = await post('forgot', { email: v('email') }); show(d.message, true); f.reset(); }
      if (page === 'reset.html') {
        if (v('pw') !== v('pw2')) throw new Error('Passwords do not match');
        const token = new URLSearchParams(location.search).get('token'); if (!token) throw new Error('Reset link is missing its token. Open the link from your email again.');
        await post('reset', { token, password: v('pw') }); show('Password updated. Redirecting to login…', true); setTimeout(() => location.href = '/admin/login.html', 1500);
      }
    } catch (ex) { show(ex.message); }
    b.disabled = false; b.textContent = t;
  });
})();
