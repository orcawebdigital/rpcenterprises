/* Shared helpers: config, API, cart, header, footer data, toasts */
(function () {
  const C = window.RPC_CONFIG;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => '₹' + Number(n || 0).toLocaleString('en-IN');

  async function rawApi(path, opts = {}) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), opts.timeout || 60000); // Render free tier can take ~50s to wake up
    try {
      const r = await fetch(C.API_BASE + path, {
        method: opts.method || 'GET', signal: ctrl.signal,
        headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
        body: opts.body ? JSON.stringify(opts.body) : undefined
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Something went wrong');
      return d;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('The server is taking too long. Please try again.');
      if (e instanceof TypeError) throw new Error('Could not reach the server. Check your internet and try again.');
      throw e;
    } finally { clearTimeout(t); }
  }

  /* Services / FAQs / reviews: if the server is slow to answer (free hosting wakes up slowly), show the copy from the
     last visit after 0.7 s instead of leaving "Loading..." on screen. The fresh answer is saved for next time. */
  function api(path, opts = {}) {
    if (opts.method || !/^\/(services|faqs|testimonials)$/.test(path)) return rawApi(path, opts);
    const key = 'rpc_c' + path; let hit = null; try { hit = JSON.parse(localStorage.getItem(key)); } catch { }
    const net = rawApi(path, opts).then(d => { try { localStorage.setItem(key, JSON.stringify(d)); } catch { } return d; });
    if (!hit) return net;
    return Promise.race([net, new Promise(r => setTimeout(() => r(hit), 700))]).catch(() => hit);
  }

  /* ---------- cart (localStorage) ---------- */
  const KEY = 'rpc_cart_v1';
  const cart = {
    get() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } },
    set(items) { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { } cart.badge(); document.dispatchEvent(new CustomEvent('cart:change')); },
    has(id) { return cart.get().some(i => i.id === id); },
    qty(id) { const i = cart.get().find(i => i.id === id); return i ? i.qty : 0; },
    add(s) { const items = cart.get(); const f = items.find(i => i.id === s.id); if (f) f.qty = Math.min(f.qty + 1, 10); else items.push({ id: s.id, title: s.title, price: s.price, note: s.price_note, qty: 1 }); cart.set(items); },
    setQty(id, q) { let items = cart.get(); items = q < 1 ? items.filter(i => i.id !== id) : items.map(i => i.id === id ? { ...i, qty: Math.min(q, 10) } : i); cart.set(items); },
    clear() { cart.set([]); },
    count() { return cart.get().reduce((n, i) => n + i.qty, 0); },
    total() { return cart.get().reduce((t, i) => t + (i.price || 0) * i.qty, 0); },
    badge() { $$('[data-cart-count]').forEach(b => { const n = cart.count(); b.textContent = n; b.hidden = !n; }); }
  };

  function toast(msg, type) {
    let box = $('#toasts'); if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const t = document.createElement('div'); t.className = 'toast ' + (type || ''); t.textContent = msg; box.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 3200);
  }

  /* ---------- business settings (footer, contact info) ---------- */
  async function settings() {
    try { const c = JSON.parse(sessionStorage.getItem('rpc_settings')); if (c && Date.now() - c.t < 600000) return c.d; } catch { }
    try { const d = await api('/settings', { timeout: 15000 }); sessionStorage.setItem('rpc_settings', JSON.stringify({ t: Date.now(), d })); return d; } catch { return {}; }
  }
  const waLink = (text, num) => `https://wa.me/${num || C.WHATSAPP_NUMBER}${text ? '?text=' + encodeURIComponent(text) : ''}`;

  function applySettings(s) {
    const phone = (s.phone || C.PHONE).replace(/\D/g, '').slice(-10);
    const pretty = phone.replace(/(\d{5})(\d{5})/, '$1 $2');
    const wa = s.whatsapp || C.WHATSAPP_NUMBER;
    $$('[data-tel]').forEach(a => { a.href = 'tel:+91' + phone; if (a.hasAttribute('data-tel-text')) (a.querySelector('[data-tel-label]') || a).textContent = pretty; });
    $$('[data-wa]').forEach(a => { a.href = waLink(a.dataset.wa || 'Hi, I need a repair service.', wa); a.target = '_blank'; a.rel = 'noopener'; });
    $$('[data-s]').forEach(el => { const v = s[el.dataset.s]; if (v) { el.textContent = v; el.closest('[data-s-wrap]')?.removeAttribute('hidden'); } });
    $$('[data-s-link]').forEach(a => { const v = s[a.dataset.sLink]; if (v) { a.href = v; a.hidden = false; } });
  }

  function initLayout() {
    cart.badge();
    const nav = $('#nav'), btn = $('#menuBtn'), hdr = $('.site-header'), hero = $('#scrub');
    const upd = () => { if (!hdr) return; hdr.classList.toggle('scrolled', scrollY > 8); if (hero) hdr.classList.toggle('over', hero.getBoundingClientRect().bottom > (hdr.offsetHeight || 64) && !document.body.classList.contains('nav-open')); };
    if (btn) {
      btn.addEventListener('click', () => { const o = nav.classList.toggle('open'); btn.setAttribute('aria-expanded', o); document.body.classList.toggle('nav-open', o); upd(); });
      nav.addEventListener('click', e => { if (e.target.closest('a')) { nav.classList.remove('open'); btn.setAttribute('aria-expanded', false); document.body.classList.remove('nav-open'); upd(); } });
      document.addEventListener('keydown', e => { if (e.key === 'Escape') { nav.classList.remove('open'); document.body.classList.remove('nav-open'); upd(); } });
    }
    upd(); addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd);
    applySettings({});
    settings().then(applySettings);
  }

  window.RPC = { C, $, $$, esc, money, api, cart, toast, settings, waLink, applySettings };
  document.addEventListener('DOMContentLoaded', initLayout);
})();
