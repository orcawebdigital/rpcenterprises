(function () {
  const API = window.RPC_CONFIG.API_BASE + '/admin';
  const TOKEN = () => localStorage.getItem('rpc_admin_token');
  if (!TOKEN()) location.replace('/admin/login.html');
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => '₹' + Number(n || 0).toLocaleString('en-IN');
  const fdate = d => d ? new Date(d.replace(' ', 'T')).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const STATUS = { new: 'New', confirmed: 'Confirmed', in_progress: 'In progress', completed: 'Completed', cancelled: 'Cancelled' };
  const view = $('#view');

  async function api(path, o = {}) {
    const h = { Authorization: 'Bearer ' + TOKEN() };
    let body = o.body;
    if (body && !(body instanceof FormData)) { h['Content-Type'] = 'application/json'; body = JSON.stringify(body); }
    const r = await fetch(API + path, { method: o.method || 'GET', headers: h, body }).catch(() => { throw new Error('Could not reach the server.'); });
    if (r.status === 401) { localStorage.removeItem('rpc_admin_token'); location.replace('/admin/login.html'); throw new Error('Session expired'); }
    if (o.raw) return r;
    const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Request failed'); return d;
  }
  function toast(m, err) { const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 3000); }
  const guard = fn => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message, true); } };

  function modal(title, html, onSubmit, submitText = 'Save') {
    const ov = document.createElement('div'); ov.className = 'ov';
    ov.innerHTML = `<form class="modal" novalidate><h2>${esc(title)}</h2><div class="alert err" hidden></div>${html}<div class="bar"><button type="button" class="btn ghost" data-x>Cancel</button>${onSubmit ? `<button class="btn">${submitText}</button>` : ''}</div></form>`;
    document.body.appendChild(ov);
    const close = () => ov.remove(), f = $('form', ov);
    $('[data-x]', ov).onclick = close; ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
    f.addEventListener('submit', async e => {
      e.preventDefault(); const b = $('.bar .btn:not(.ghost)', f), al = $('.alert', f); al.hidden = true; b.disabled = true;
      try { await onSubmit(f, close); } catch (ex) { al.textContent = ex.message; al.hidden = false; b.disabled = false; }
    });
    return { close, form: f };
  }
  const confirmDel = (msg, fn) => { if (confirm(msg)) guard(fn)(); };

  /* ---------- routing ---------- */
  const routes = { dashboard, bookings, services, messages, reviews: () => reviews(), faqs: () => faqs(), settings, account };
  async function route() {
    const name = (location.hash.slice(1) || 'dashboard').split('?')[0];
    $$('.side a.nav').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + name));
    $('#side').classList.remove('open');
    view.innerHTML = '<div class="empty">Loading…</div>';
    try { await (routes[name] || dashboard)(); } catch (e) { view.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
    badges();
  }
  async function badges() {
    try { const s = await api('/stats'); const n = $('#pNew'), m = $('#pMsg'); n.hidden = !s.bookings.new_count; n.textContent = s.bookings.new_count; m.hidden = !s.unreadMessages; m.textContent = s.unreadMessages; } catch { }
  }
  addEventListener('hashchange', route);
  $('#burger').onclick = () => $('#side').classList.toggle('open');
  $('#logout').onclick = e => { e.preventDefault(); localStorage.removeItem('rpc_admin_token'); location.href = '/admin/login.html'; };
  api('/auth/me').then(a => { $('#who').textContent = a.name + ' · ' + a.email; }).catch(() => { });

  /* ---------- dashboard ---------- */
  async function dashboard() {
    const s = await api('/stats'), b = s.bookings;
    view.innerHTML = `<div class="page-title"><h1>Dashboard</h1></div>
    <div class="stats">
      <div class="card stat"><b>${b.new_count}</b><span>New bookings</span></div>
      <div class="card stat"><b>${b.today}</b><span>Received today</span></div>
      <div class="card stat"><b>${b.confirmed + b.in_progress}</b><span>Confirmed / in progress</span></div>
      <div class="card stat"><b>${b.completed}</b><span>Completed</span></div>
      <div class="card stat"><b>${money(b.revenue)}</b><span>Estimated value of completed jobs</span></div>
      <div class="card stat"><b>${s.unreadMessages}</b><span>Unread messages</span></div>
    </div>
    <div class="grid2">
      <div class="card"><h3 style="margin-bottom:.8rem">Recent bookings</h3>${s.recent.length ? `<table>${s.recent.map(r => `<tr><td><strong>${esc(r.customer_name)}</strong><br><span class="muted">${esc(r.ref)} · ${fdate(r.created_at)}</span></td><td><span class="tag st-${r.status}">${STATUS[r.status]}</span></td><td>${money(r.total)}</td></tr>`).join('')}</table><p style="margin:.8rem 0 0"><a href="#bookings">View all bookings</a></p>` : '<div class="empty">No bookings yet.</div>'}</div>
      <div class="card"><h3 style="margin-bottom:.8rem">Most booked services</h3>${s.top.length ? s.top.map(t => `<div style="display:flex;justify-content:space-between;padding:.4rem 0;border-bottom:1px solid var(--line)"><span>${esc(t.title)}</span><strong>${t.n}</strong></div>`).join('') : '<div class="empty">No data yet.</div>'}
      <p class="muted" style="margin:.8rem 0 0">${s.activeServices} active services on the website.</p></div>
    </div>`;
  }

  /* ---------- bookings ---------- */
  let bq = { status: '', q: '', page: 1 };
  async function bookings() {
    view.innerHTML = `<div class="page-title"><h1>Bookings</h1><button class="btn ghost" id="csv">Export CSV</button></div>
    <div class="filters"><input id="bs" placeholder="Search name, phone or booking ID" value="${esc(bq.q)}"><select id="bst"><option value="">All statuses</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${bq.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div><div id="bl"></div>`;
    let tm; $('#bs').oninput = e => { clearTimeout(tm); tm = setTimeout(() => { bq.q = e.target.value; bq.page = 1; loadB(); }, 350); };
    $('#bst').onchange = e => { bq.status = e.target.value; bq.page = 1; loadB(); };
    $('#csv').onclick = guard(async () => {
      const qs = new URLSearchParams({ status: bq.status, q: bq.q }); const r = await api('/bookings/export.csv?' + qs, { raw: true });
      const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = 'bookings.csv'; a.click();
    });
    await loadB();
  }
  async function loadB() {
    const qs = new URLSearchParams({ status: bq.status, q: bq.q, page: bq.page }); const d = await api('/bookings?' + qs); const box = $('#bl');
    if (!d.rows.length) { box.innerHTML = '<div class="card empty">No bookings found.</div>'; return; }
    box.innerHTML = `<div class="tbl"><table class="resp"><thead><tr><th>Booking</th><th>Customer</th><th>Services</th><th>Visit</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>${d.rows.map(r => `<tr data-id="${r.id}">
      <td data-l="Booking"><strong>${esc(r.ref)}</strong><br><span class="muted">${fdate(r.created_at)}</span></td>
      <td data-l="Customer">${esc(r.customer_name)}<br><a href="tel:${esc(r.phone)}">${esc(r.phone)}</a> · <a target="_blank" rel="noopener" href="https://wa.me/91${esc(r.phone)}">WhatsApp</a></td>
      <td data-l="Services">${r.items.map(i => `${esc(i.title)} ×${i.qty}`).join('<br>')}</td>
      <td data-l="Visit">${esc(r.preferred_date || 'Any day')}<br><span class="muted">${esc(r.preferred_slot || '')}</span></td>
      <td data-l="Total">${money(r.total)}</td>
      <td data-l="Status"><select data-st>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${r.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
      <td><div class="acts"><button class="btn ghost sm" data-view>Details</button><button class="btn danger sm" data-del>Delete</button></div></td></tr>`).join('')}</tbody></table></div>
      <div class="pager"><button class="btn ghost sm" id="pp" ${d.page <= 1 ? 'disabled' : ''}>Previous</button><span>Page ${d.page} of ${d.pages} (${d.total})</span><button class="btn ghost sm" id="pn" ${d.page >= d.pages ? 'disabled' : ''}>Next</button></div>`;
    $('#pp').onclick = () => { bq.page--; loadB(); }; $('#pn').onclick = () => { bq.page++; loadB(); };
    $$('tr[data-id]', box).forEach(tr => {
      const r = d.rows.find(x => x.id == tr.dataset.id);
      $('[data-st]', tr).onchange = guard(async e => { await api('/bookings/' + r.id, { method: 'PATCH', body: { status: e.target.value } }); toast('Status updated'); badges(); });
      $('[data-del]', tr).onclick = () => confirmDel(`Delete booking ${r.ref}? This cannot be undone.`, async () => { await api('/bookings/' + r.id, { method: 'DELETE' }); toast('Booking deleted'); loadB(); });
      $('[data-view]', tr).onclick = () => modal('Booking ' + r.ref, `
        <p><strong>${esc(r.customer_name)}</strong> · <a href="tel:${esc(r.phone)}">${esc(r.phone)}</a>${r.email ? ' · ' + esc(r.email) : ''}</p>
        <p>${esc(r.address)}${r.pincode ? ' – ' + esc(r.pincode) : ''}</p>
        <p class="muted">Preferred: ${esc(r.preferred_date || 'Any day')} ${esc(r.preferred_slot || '')}</p>
        <ul>${r.items.map(i => `<li>${esc(i.title)} ×${i.qty} – ${i.price != null ? money(i.price * i.qty) : 'Quote after inspection'}</li>`).join('')}</ul>
        <p><strong>Total ${money(r.total)}</strong></p>${r.notes ? `<p class="msg-body"><strong>Customer notes:</strong> ${esc(r.notes)}</p>` : ''}
        <div class="fg"><label>Internal notes (not visible to customer)</label><textarea name="admin_notes">${esc(r.admin_notes || '')}</textarea></div>`,
        async (f, close) => { await api('/bookings/' + r.id, { method: 'PATCH', body: { admin_notes: f.elements.admin_notes.value } }); toast('Notes saved'); close(); loadB(); });
    });
  }

  /* ---------- services ---------- */
  async function services() {
    const list = await api('/services'); const cats = [...new Set(list.map(s => s.category))];
    view.innerHTML = `<div class="page-title"><h1>Services</h1><button class="btn" id="add">Add service</button></div>
    ${list.length ? `<div class="tbl"><table class="resp"><thead><tr><th></th><th>Service</th><th>Category</th><th>Price</th><th>Status</th><th></th></tr></thead><tbody>${list.map(s => `<tr data-id="${s.id}">
      <td>${s.image_url ? `<img class="thumb" src="${esc(s.image_url)}" alt="">` : '<div class="thumb"></div>'}</td>
      <td data-l="Service"><strong>${esc(s.title)}</strong>${s.is_featured ? ' <span class="tag">Featured</span>' : ''}<br><span class="muted">${esc(s.duration || '')}</span></td>
      <td data-l="Category">${esc(s.category)}</td>
      <td data-l="Price">${s.price != null ? money(s.price) : '—'}<br><span class="muted">${esc(s.price_note || '')}</span></td>
      <td data-l="Status"><span class="tag ${s.is_active ? '' : 'off'}">${s.is_active ? 'Visible' : 'Hidden'}</span></td>
      <td><div class="acts"><button class="btn ghost sm" data-edit>Edit</button><button class="btn danger sm" data-del>Delete</button></div></td></tr>`).join('')}</tbody></table></div>` : '<div class="card empty">No services yet. Add your first service.</div>'}`;
    $('#add').onclick = () => svcForm(null, cats);
    $$('tr[data-id]').forEach(tr => { const s = list.find(x => x.id == tr.dataset.id);
      $('[data-edit]', tr).onclick = () => svcForm(s, cats);
      $('[data-del]', tr).onclick = () => confirmDel(`Delete "${s.title}"?`, async () => { await api('/services/' + s.id, { method: 'DELETE' }); toast('Service deleted'); services(); }); });
  }
  function svcForm(s, cats) {
    s = s || { is_active: 1, is_featured: 0, sort_order: 0 };
    modal(s.id ? 'Edit service' : 'Add service', `
      <div class="row2"><div class="fg"><label>Title</label><input name="title" required value="${esc(s.title || '')}"></div>
      <div class="fg"><label>Category</label><input name="category" list="cats" required value="${esc(s.category || '')}"><datalist id="cats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist></div></div>
      <div class="fg"><label>Description</label><textarea name="description">${esc(s.description || '')}</textarea></div>
      <div class="fg"><label>What's included (one per line)</label><textarea name="includes">${esc(s.includes || '')}</textarea></div>
      <div class="row2"><div class="fg"><label>Price (₹) — leave empty for "quote after inspection"</label><input name="price" type="number" min="0" step="1" value="${s.price ?? ''}"></div>
      <div class="fg"><label>Price note (e.g. Starting price)</label><input name="price_note" value="${esc(s.price_note || '')}"></div></div>
      <div class="row2"><div class="fg"><label>Duration</label><input name="duration" value="${esc(s.duration || '')}" placeholder="45–60 min"></div>
      <div class="fg"><label>Sort order (small = first)</label><input name="sort_order" type="number" value="${s.sort_order || 0}"></div></div>
      <div class="chk"><input type="checkbox" name="is_active" id="ia" ${s.is_active ? 'checked' : ''}><label for="ia">Show on website</label></div>
      <div class="chk"><input type="checkbox" name="is_featured" id="if" ${s.is_featured ? 'checked' : ''}><label for="if">Show on home page (featured)</label></div>
      <div class="fg"><label>Image (JPG, PNG or WebP, max 5 MB)</label><input type="file" name="image" accept="image/jpeg,image/png,image/webp">
      ${s.image_url ? `<img class="prev" src="${esc(s.image_url)}" alt=""><div class="chk" style="margin-top:.4rem"><input type="checkbox" name="remove_image" id="ri"><label for="ri">Remove current image</label></div>` : ''}<p class="hint">Uploaded to Cloudinary.</p></div>`,
      async (f, close) => {
        const fd = new FormData();
        ['title', 'category', 'description', 'includes', 'price', 'price_note', 'duration', 'sort_order'].forEach(k => fd.append(k, f.elements[k].value));
        fd.append('is_active', f.elements.is_active.checked); fd.append('is_featured', f.elements.is_featured.checked);
        if (f.elements.remove_image && f.elements.remove_image.checked) fd.append('remove_image', 'true');
        if (f.elements.image.files[0]) fd.append('image', f.elements.image.files[0]);
        await api(s.id ? '/services/' + s.id : '/services', { method: s.id ? 'PUT' : 'POST', body: fd });
        toast('Service saved'); close(); services();
      });
  }

  /* ---------- messages ---------- */
  async function messages() {
    const list = await api('/messages');
    view.innerHTML = `<div class="page-title"><h1>Messages</h1></div>${list.length ? `<div class="tbl"><table class="resp"><tbody>${list.map(m => `<tr class="${m.is_read ? '' : 'unread'}" data-id="${m.id}">
      <td data-l="From"><strong>${esc(m.name)}</strong><br>${m.phone ? `<a href="tel:${esc(m.phone)}">${esc(m.phone)}</a> · <a target="_blank" rel="noopener" href="https://wa.me/91${esc(m.phone)}">WhatsApp</a><br>` : ''}${m.email ? `<a href="mailto:${esc(m.email)}">${esc(m.email)}</a>` : ''}<br><span class="muted">${fdate(m.created_at)}</span></td>
      <td data-l="Message">${m.subject ? `<strong>${esc(m.subject)}</strong><br>` : ''}<span class="msg-body">${esc(m.message)}</span></td>
      <td><div class="acts"><button class="btn ghost sm" data-read>${m.is_read ? 'Mark unread' : 'Mark read'}</button><button class="btn danger sm" data-del>Delete</button></div></td></tr>`).join('')}</tbody></table></div>` : '<div class="card empty">No messages yet.</div>'}`;
    $$('tr[data-id]').forEach(tr => { const m = list.find(x => x.id == tr.dataset.id);
      $('[data-read]', tr).onclick = guard(async () => { await api('/messages/' + m.id, { method: 'PATCH', body: { is_read: !m.is_read } }); messages(); badges(); });
      $('[data-del]', tr).onclick = () => confirmDel('Delete this message?', async () => { await api('/messages/' + m.id, { method: 'DELETE' }); messages(); }); });
  }

  /* ---------- simple CRUD: reviews, faqs ---------- */
  function crud({ title, path, cols, fields, empty }) {
    return async function () {
      const list = await api(path);
      view.innerHTML = `<div class="page-title"><h1>${title}</h1><button class="btn" id="add">Add</button></div>${list.length ? `<div class="tbl"><table class="resp"><tbody>${list.map(r => `<tr data-id="${r.id}">${cols(r)}<td><div class="acts"><button class="btn ghost sm" data-edit>Edit</button><button class="btn danger sm" data-del>Delete</button></div></td></tr>`).join('')}</tbody></table></div>` : `<div class="card empty">${empty}</div>`}`;
      const form = r => modal(r ? 'Edit' : 'Add', fields(r || { is_active: 1, rating: 5, sort_order: 0 }), async (f, close) => {
        const body = {}; $$('[name]', f).forEach(el => body[el.name] = el.type === 'checkbox' ? el.checked : el.value);
        await api(r ? `${path}/${r.id}` : path, { method: r ? 'PUT' : 'POST', body }); toast('Saved'); close(); route();
      });
      $('#add').onclick = () => form(null);
      $$('tr[data-id]').forEach(tr => { const r = list.find(x => x.id == tr.dataset.id); $('[data-edit]', tr).onclick = () => form(r); $('[data-del]', tr).onclick = () => confirmDel('Delete this item?', async () => { await api(`${path}/${r.id}`, { method: 'DELETE' }); route(); }); });
    };
  }
  const active = r => `<div class="chk"><input type="checkbox" name="is_active" id="ia" ${r.is_active ? 'checked' : ''}><label for="ia">Show on website</label></div>`;
  const reviews = crud({ title: 'Customer reviews', path: '/testimonials', empty: 'No reviews yet. Add real customer reviews here and they will appear on the home page.',
    cols: r => `<td data-l="Review"><strong>${esc(r.name)}</strong>${r.location ? ', ' + esc(r.location) : ''} <span class="muted">${'★'.repeat(r.rating)}</span><br>${esc(r.text)}</td><td data-l="Status"><span class="tag ${r.is_active ? '' : 'off'}">${r.is_active ? 'Visible' : 'Hidden'}</span></td>`,
    fields: r => `<div class="row2"><div class="fg"><label>Name</label><input name="name" required value="${esc(r.name || '')}"></div><div class="fg"><label>Location</label><input name="location" value="${esc(r.location || '')}"></div></div>
      <div class="fg"><label>Rating</label><select name="rating">${[5, 4, 3, 2, 1].map(n => `<option ${r.rating == n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="fg"><label>Review</label><textarea name="text" required>${esc(r.text || '')}</textarea></div>${active(r)}` });
  const faqs = crud({ title: 'FAQs', path: '/faqs', empty: 'No FAQs yet.',
    cols: r => `<td data-l="Question"><strong>${esc(r.question)}</strong><br><span class="muted">${esc(r.answer)}</span></td><td data-l="Status"><span class="tag ${r.is_active ? '' : 'off'}">${r.is_active ? 'Visible' : 'Hidden'}</span></td>`,
    fields: r => `<div class="fg"><label>Question</label><input name="question" required value="${esc(r.question || '')}"></div><div class="fg"><label>Answer</label><textarea name="answer" required>${esc(r.answer || '')}</textarea></div>
      <div class="fg"><label>Sort order (small = first)</label><input name="sort_order" type="number" value="${r.sort_order || 0}"></div>${active(r)}` });

  /* ---------- settings & account ---------- */
  async function settings() {
    const s = await api('/settings');
    const F = [['business_name', 'Business name'], ['phone', 'Phone (shown on site)'], ['whatsapp', 'WhatsApp number (with 91)'], ['email', 'Email'], ['working_hours', 'Working hours'], ['service_area', 'Areas you serve'], ['address', 'Address'], ['tagline', 'Footer tagline'], ['facebook', 'Facebook URL'], ['instagram', 'Instagram URL'], ['google_maps', 'Google Maps link']];
    view.innerHTML = `<div class="page-title"><h1>Business settings</h1></div><form class="card" id="sf" style="max-width:640px">${F.map(([k, l]) => `<div class="fg"><label>${l}</label><input name="${k}" value="${esc(s[k])}"></div>`).join('')}<p class="hint">WhatsApp bookings are sent to the WhatsApp number above.</p><button class="btn">Save settings</button></form>`;
    $('#sf').onsubmit = guard(async e => { e.preventDefault(); await api('/settings', { method: 'PUT', body: Object.fromEntries(new FormData(e.target)) }); toast('Settings saved'); });
  }
  async function account() {
    const me = await api('/auth/me');
    view.innerHTML = `<div class="page-title"><h1>My account</h1></div><div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">
    <form class="card" id="pf"><h3 style="margin-bottom:1rem">Profile</h3><div class="fg"><label>Name</label><input name="name" value="${esc(me.name)}" required></div><div class="fg"><label>Email (used to log in and reset password)</label><input name="email" type="email" value="${esc(me.email)}" required></div><button class="btn">Save profile</button></form>
    <form class="card" id="pw"><h3 style="margin-bottom:1rem">Change password</h3><div class="fg"><label>Current password</label><input name="current" type="password" autocomplete="current-password" required></div><div class="fg"><label>New password (min 8 characters)</label><input name="password" type="password" minlength="8" autocomplete="new-password" required></div><button class="btn">Update password</button></form></div>`;
    $('#pf').onsubmit = guard(async e => { e.preventDefault(); await api('/auth/profile', { method: 'PUT', body: Object.fromEntries(new FormData(e.target)) }); toast('Profile saved'); });
    $('#pw').onsubmit = guard(async e => { e.preventDefault(); await api('/auth/change-password', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); e.target.reset(); toast('Password updated'); });
  }

  route();
})();
