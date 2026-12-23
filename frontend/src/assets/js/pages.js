/* Page-specific behaviour. Each block runs only on its own page. */
(function () {
  const { $, $$, esc, money, api, cart, toast, C, waLink } = window.RPC;
  const page = document.body.dataset.page;
  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>';
  const STATUS = { new: 'Received', confirmed: 'Confirmed', in_progress: 'In progress', completed: 'Completed', cancelled: 'Cancelled' };

  /* ---------- services ---------- */
  let services = [];
  const priceHtml = s => s.price != null ? `<div class="price">${money(s.price)}${s.price_note ? `<small>${esc(s.price_note)}</small>` : ''}</div>` : `<div class="price" style="font-size:1.35rem">${esc(s.price_note || 'Quote after inspection')}</div>`;
  function actionHtml(s) {
    const q = cart.qty(s.id);
    return q ? `<div class="stepper" data-id="${s.id}"><button data-act="dec" aria-label="Remove one">−</button><span aria-live="polite">${q}</span><button data-act="inc" aria-label="Add one">+</button></div>`
      : `<button class="btn btn-primary btn-sm" data-act="add" data-id="${s.id}">Add to cart</button>`;
  }
  /* Service photos (assets/img/services). An image_url set in the admin panel always wins; otherwise the photo is picked from
     the service title. The 20 photos were matched by what they show, so a few differ from their file numbers. */
  const SP = '/assets/img/services/';
  const IMG_RULES = [
    [/washing.*pcb/, '06_AC_PCB_Electronics_Repair'], [/drum/, '13_Washing_Machine_PCB_Repair'], [/washing.*uninstall/, '14_Washing_Machine_Drum_Cleaning'],
    [/washing.*install/, '15_Washing_Machine_Installation'], [/washing.*maint/, '16_Washing_Machine_Uninstallation'], [/cabinet/, '17_Washing_Machine_Maintenance'],
    [/washing/, '12_Washing_Machine_Repair'], [/washer/, '18_Washing_Machine_Cabinet_Body_Replacement'], [/dryer/, '20_Dryer_Repair'],
    [/gas/, '08_AC_Gas_Leak_Fix_Refill'], [/water leak/, '05_AC_Water_Leakage_Repair'], [/pcb|electronic/, '06_AC_PCB_Electronics_Repair'],
    [/compressor|motor|capacitor/, '07_AC_Compressor_Motor_Capacitor_Replacement'], [/amc|annual maintenance/, '11_AC_Annual_Maintenance_Contract'],
    [/uninstall/, '10_AC_Uninstallation'], [/install/, '09_Split_AC_Installation'], [/window/, '03_Window_AC_Service'],
    [/deep clean|jet pump/, '02_Split_AC_Deep_Cleaning_Jet_Pump'], [/general service/, '01_Split_AC_General_Service'], [/not working|inspection/, '04_AC_Not_Working_Inspection_Repair']
  ];
  function imgFor(s) {
    if (s.image_url) return s.image_url;
    const t = String(s.title || '').toLowerCase(), r = IMG_RULES.find(([re]) => re.test(t));
    return r ? SP + r[1] + '.webp' : '';
  }
  /* ---- "Read more": detail text from service-details.js ---- */
  const detailOf = s => (window.RPC_DETAILS && RPC_DETAILS.find(s.title)) || null;
  function detailHtml(s) {
    const d = detailOf(s); if (!d) return '';
    const tags = d.repair ? ['Estimate before work starts', '30 Days repair warranty', 'Pay after the work'] : ['Pay after the work is completed'];
    return `<p class="dt-over">${esc(d.over)}</p>
      <div class="dt-cols"><div><h4>${esc(d.whyTitle || 'Signs you may need this')}</h4><ul class="dt-why">${d.why.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div><h4>What the technician does</h4><ol class="dt-steps">${d.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div></div>
      ${d.benefits ? `<div class="dt-ben"><h4>${esc(d.benefits.t)}</h4><ul class="dt-why">${d.benefits.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
      ${d.rates ? `<div class="dt-rates"><h4>Approximate rate guide</h4><p class="dt-ratesnote">${esc(d.rateNote || '')}</p><div class="dt-rg">${d.rates.map(g => `<div class="rg"><h5>${esc(g.t)}</h5><dl>${g.rows.map(r => `<div><dt>${esc(r[0])}</dt><dd>${money(r[1])}</dd></div>`).join('')}</dl></div>`).join('')}</div></div>` : ''}
      <p class="dt-note"><b>Good to know.</b> ${esc(d.note)}</p>
      <ul class="dt-tags">${tags.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  }
  const moreBtn = (s, inline) => detailOf(s) ? `<button type="button" class="more" data-act="more"${inline ? ' aria-expanded="false"' : ' aria-haspopup="dialog"'}><span>Read more</span><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>` : '';
  let modal = null;
  function closeModal() {
    if (!modal || modal.hidden) return; modal.classList.remove('show'); document.documentElement.classList.remove('modal-open');
    const last = modal._last; setTimeout(() => { modal.hidden = true; }, 260); last && last.focus && last.focus();
  }
  function openModal(s) {
    if (!modal) {
      modal = document.createElement('div'); modal.className = 'modal'; modal.hidden = true;
      modal.innerHTML = '<div class="modal-bg" data-close></div><div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="mTitle" tabindex="-1"><button type="button" class="modal-x" data-close aria-label="Close">×</button><div class="modal-body"></div></div>';
      document.body.appendChild(modal);
      modal.addEventListener('click', e => {
        if (e.target.closest('[data-close]')) return closeModal();
        const b = e.target.closest('[data-act]'), sv = modal._s; if (!b || !sv) return;
        if (b.dataset.act === 'add') { cart.add(sv); toast(`${sv.title} added to cart`); }
        if (b.dataset.act === 'inc') cart.setQty(sv.id, cart.qty(sv.id) + 1);
        if (b.dataset.act === 'dec') cart.setQty(sv.id, cart.qty(sv.id) - 1);
        const html = actionHtml(sv); $('.act', modal).innerHTML = html;
        const t = document.querySelector(`.tile[data-svc="${sv.id}"] .act`); if (t) t.innerHTML = html;
      });
      document.addEventListener('keydown', e => {
        if (modal.hidden) return; if (e.key === 'Escape') return closeModal();
        if (e.key === 'Tab') { const f = $$('button,a[href]', modal.querySelector('.modal-panel')).filter(x => !x.disabled); if (!f.length) return; const a = f[0], z = f[f.length - 1];
          if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
      });
    }
    modal._s = s; modal._last = document.activeElement; const img = imgFor(s);
    $('.modal-body', modal).innerHTML = `${img ? `<img class="m-photo" src="${esc(img)}" alt="" decoding="async">` : ''}
      <div class="m-text"><span class="svc-cat">${esc(s.category)}${s.duration ? ' · ' + esc(s.duration) : ''}</span><h3 id="mTitle">${esc(s.title)}</h3>
      ${s.description ? `<p class="m-desc">${esc(s.description)}</p>` : ''}
      ${s.includes && s.includes.length ? `<ul class="m-inc">${s.includes.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}${detailHtml(s)}</div>
      <div class="modal-foot">${priceHtml(s)}<div class="act">${actionHtml(s)}</div></div>`;
    modal.hidden = false; $('.modal-panel', modal).scrollTop = 0; document.documentElement.classList.add('modal-open');
    requestAnimationFrame(() => { modal.classList.add('show'); $('.modal-panel', modal).focus(); });
  }
  function toggleInline(el, b) {
    const w = $('.dt-wrap', el); if (!w) return; const open = !w.classList.contains('open');
    w.classList.toggle('open', open); b.setAttribute('aria-expanded', open); $('span', b).textContent = open ? 'Show less' : 'Read more'; w.setAttribute('aria-hidden', !open);
  }
  function card(s, full) {
    return `<article class="svc rv" data-svc="${s.id}">
      <div class="svc-main">${imgFor(s) ? `<img class="svc-thumb" src="${esc(imgFor(s))}" alt="${esc(s.title)}" width="128" height="106" loading="lazy" decoding="async">` : ''}
      <div><span class="svc-cat">${esc(s.category)}${s.duration ? ' · ' + esc(s.duration) : ''}</span><h3>${esc(s.title)}</h3>
      ${s.description ? `<p>${esc(s.description)}</p>` : ''}
      ${full && s.includes.length ? `<ul>${s.includes.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}${full ? moreBtn(s, true) : ''}</div></div>
      <div class="svc-side">${priceHtml(s)}<div class="act">${actionHtml(s)}</div></div>
      ${full && detailOf(s) ? `<div class="dt-wrap" aria-hidden="true"><div class="dt">${detailHtml(s)}</div></div>` : ''}</article>`;
  }
  const KIND = s => { const t = (s.category + ' ' + s.title).toLowerCase(); return /dryer/.test(t) ? 'dryer' : /wash/.test(t) ? 'wash' : /gas|refill|leak/.test(t) ? 'gas' : /install|shift/.test(t) ? 'tool' : 'ac'; };
  const MACH = '<rect x="3.5" y="2.5" width="17" height="19" rx="2"/><circle cx="12" cy="13" r="5"/><path d="M7 5.5h2"/>';
  const ICONS = {
    ac: '<g class="a-spin"><path d="M12 2v20M4.2 7l15.6 10M4.2 17 19.8 7"/><path d="M9.5 3.8 12 6.3l2.5-2.5M9.5 20.2l2.5-2.5 2.5 2.5"/></g>',
    wash: MACH + '<g class="a-spin" style="transform-origin:12px 13px"><circle cx="12" cy="13" r="2" stroke-dasharray="2.6 2.4"/></g>',
    dryer: MACH + '<path class="a-heat" d="M8.5 12.5c1-1.2 2 1.2 3 0s2 1.2 3 0M8.5 15c1-1.2 2 1.2 3 0s2 1.2 3 0"/>',
    gas: '<path d="M4 17a8 8 0 1 1 16 0"/><path d="M6.5 11.5l1 .8M12 8v1.2M17.5 11.5l-1 .8M3 20.5h18"/><g class="a-needle"><path d="M12 17l3.6-4.6"/></g><circle cx="12" cy="17" r="1.3"/>',
    tool: '<g class="a-wob"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></g>'
  };
  const ico = k => `<span class="t-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${ICONS[k]}</svg></span>`;
  const photo = (src, k) => src ? `<div class="t-photo"><img src="${esc(src)}" alt="" decoding="async">${ico(k)}</div>` : ico(k);
  const FALLBACK = [['ac', 'AC service and deep cleaning', 'Foam and jet-pump cleaning for split and window ACs.', SP + '02_Split_AC_Deep_Cleaning_Jet_Pump.webp'], ['ac', 'AC fault repair', 'Not cooling, water leakage, noise, PCB, capacitor and motor faults.', SP + '04_AC_Not_Working_Inspection_Repair.webp'], ['wash', 'Washing machine repair', 'Front-load and top-load: no power, drainage, spinning, leakage, noise and PCB faults.', SP + '12_Washing_Machine_Repair.webp'], ['dryer', 'Dryer and washer-dryer repair', 'Heating, drying, spinning, noise and power problems.', SP + '20_Dryer_Repair.webp'], ['gas', 'Gas refill and leak fix', 'Leak detection first, then refill for your AC\'s gas type.', SP + '08_AC_Gas_Leak_Fix_Refill.webp'], ['tool', 'Installation and shifting', 'Installation and uninstallation of split ACs and washing machines.', SP + '09_Split_AC_Installation.webp']];
  const fbTile = ([k, t, d, img]) => `<a class="tile" href="/services.html">${photo(img, k)}<h3>${t}</h3><p>${d}</p><div class="svc-side"><span class="muted" style="color:#9fb1d0">Prices on the services page</span><span class="btn btn-primary btn-sm">View</span></div></a>`;
  function tile(s) {
    return `<article class="tile" data-svc="${s.id}">${photo(imgFor(s), KIND(s))}<span class="svc-cat">${esc(s.category)}${s.duration ? ' · ' + esc(s.duration) : ''}</span><h3>${esc(s.title)}</h3>
      ${s.description ? `<p>${esc(s.description)}</p>` : ''}
      ${s.includes.length ? `<ul>${s.includes.slice(0, 3).map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}
      ${moreBtn(s, false)}
      <div class="svc-side">${priceHtml(s)}<div class="act">${actionHtml(s)}</div></div></article>`;
  }
  function bindCart(root) {
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const el = b.closest('[data-svc]'); const id = +(el ? el.dataset.svc : b.dataset.id); const s = services.find(x => x.id === id); if (!s) return;
      if (b.dataset.act === 'more') { el.classList.contains('tile') ? openModal(s) : toggleInline(el, b); return; }
      if (b.dataset.act === 'add') { cart.add(s); toast(`${s.title} added to cart`); }
      if (b.dataset.act === 'inc') cart.setQty(id, cart.qty(id) + 1);
      if (b.dataset.act === 'dec') cart.setQty(id, cart.qty(id) - 1);
      el.querySelector('.act').innerHTML = actionHtml(s);
    });
  }
  async function loadServices() {
    try { services = await api('/services'); } catch (e) { services = []; throw e; }
    return services;
  }

  if (page === 'home') {
    const box = $('#featured');
    loadServices().then(list => {
      const f = list.filter(s => s.is_featured).slice(0, 6); const show = f.length ? f : list.slice(0, 6);
      box.innerHTML = show.length ? show.map(tile).join('') + `<a class="tile tile-all" href="/services.html"><span class="svc-cat">${list.length} services</span><h3>See the full price list</h3><p>Service, repair, gas refill and installation, with prices and what each visit includes.</p><span class="btn btn-ghost">All services</span></a>` : '<div class="empty">Services will appear here soon.</div>';
      bindCart(box); window.RPCMotion && RPCMotion.hscroll();
    }).catch(() => { // server asleep or offline: still show the service categories so the section is never empty
      box.innerHTML = FALLBACK.map(fbTile).join('') + `<a class="tile tile-all" href="/services.html"><span class="svc-cat">All services</span><h3>See the full price list</h3><p>Service, repair, gas refill and installation, with prices and what each visit includes.</p><span class="btn btn-ghost">All services</span></a>`;
      window.RPCMotion && RPCMotion.hscroll();
    });
    api('/testimonials').then(r => { if (!r.length) return; $('#reviewsSec').hidden = false; $('#reviews').innerHTML = r.slice(0, 6).map(t => `<figure class="review" style="margin:0"><div class="stars" aria-label="${t.rating} out of 5">${'★'.repeat(t.rating)}${'☆'.repeat(5 - t.rating)}</div><blockquote style="margin:0">${esc(t.text)}</blockquote><footer>${esc(t.name)}${t.location ? ', ' + esc(t.location) : ''}</footer></figure>`).join(''); }).catch(() => { });
    api('/faqs').then(r => { $('#faqs').innerHTML = r.slice(0, 4).map(f => `<details class="rv"><summary>${esc(f.question)}</summary><p>${esc(f.answer)}</p></details>`).join(''); window.RPCMotion && RPCMotion.reveal(); }).catch(() => { });
  }

  if (page === 'services') {
    const grid = $('#svcGrid'), bar = $('#catBar'), q = $('#q'); let cat = 'All';
    const render = () => {
      const t = q.value.trim().toLowerCase();
      const list = services.filter(s => (cat === 'All' || s.category === cat) && (!t || (s.title + ' ' + s.description + ' ' + s.category).toLowerCase().includes(t)));
      grid.innerHTML = list.length ? list.map(s => card(s, true)).join('') : '<div class="empty" style="grid-column:1/-1">No services match your search.</div>';
      window.RPCMotion && RPCMotion.reveal();
    };
    loadServices().then(() => {
      const cats = ['All', ...new Set(services.map(s => s.category))];
      bar.innerHTML = cats.map(c => `<button class="chip" aria-pressed="${c === cat}" data-c="${esc(c)}">${esc(c)}</button>`).join('');
      render(); bindCart(grid);
      const want = new URLSearchParams(location.search).get('cat'); if (want && cats.includes(want)) { cat = want; $$('.chip', bar).forEach(b => b.setAttribute('aria-pressed', b.dataset.c === cat)); render(); }
    }).catch(e => grid.innerHTML = `<div class="empty" style="grid-column:1/-1">${esc(e.message)}<br><button class="btn btn-ghost btn-sm" onclick="location.reload()" style="margin-top:1rem">Try again</button></div>`);
    bar.addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; cat = b.dataset.c; $$('.chip', bar).forEach(x => x.setAttribute('aria-pressed', x === b)); render(); });
    q.addEventListener('input', render);
    const cb = $('#cartbar');
    const upd = () => { const n = cart.count(); cb.classList.toggle('show', n > 0); document.body.classList.toggle('has-cartbar', n > 0); $('#cbText').innerHTML = `<b>${n}</b> item${n > 1 ? 's' : ''} · <b>${money(cart.total())}</b>`; };
    document.addEventListener('cart:change', upd); upd();
  }

  /* ---------- cart & checkout ---------- */
  function waText(ref, c, items, total) {
    const lines = items.map((i, n) => `${n + 1}. ${i.title} x${i.qty}${i.price != null ? ' – ' + money(i.price * i.qty) : ' – Quote after inspection'}`);
    return ['*New Service Booking*' + (ref ? ` (${ref})` : ''), '', '*Services*', ...lines, '', `*Estimated total:* ${money(total)} (final amount confirmed after inspection)`, '',
      `*Name:* ${c.name}`, `*Phone:* ${c.phone}`, `*Address:* ${c.address}${c.pincode ? ' - ' + c.pincode : ''}`, `*Preferred:* ${c.date || 'Any day'}${c.slot ? ', ' + c.slot : ''}`, c.notes ? `*Notes:* ${c.notes}` : ''].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
  }
  if (page === 'cart') {
    const list = $('#cartList'), form = $('#checkout'), err = $('#formErr'), btn = $('#sendBtn');
    const date = $('#date'); const t = new Date(); date.min = new Date(t.getTime() - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    const draw = () => {
      const items = cart.get();
      $('#cartWrap').hidden = !items.length; $('#cartEmpty').hidden = !!items.length;
      list.innerHTML = items.map(i => `<div class="cart-item" data-id="${i.id}"><div><h3>${esc(i.title)}</h3><span class="muted">${i.price != null ? money(i.price) : esc(i.note || 'Quote after inspection')}</span></div>
        <div class="ci-right"><div class="stepper"><button data-act="dec" aria-label="Remove one">−</button><span>${i.qty}</span><button data-act="inc" aria-label="Add one">+</button></div><button class="link-btn" data-act="del">Remove</button></div></div>`).join('');
      $('#sumTotal').textContent = money(cart.total());
      $('#sumNote').hidden = !items.some(i => i.price == null);
    };
    list.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; const id = +b.closest('.cart-item').dataset.id; const q = cart.qty(id); cart.setQty(id, b.dataset.act === 'inc' ? q + 1 : b.dataset.act === 'dec' ? q - 1 : 0); draw(); });
    draw();
    // refresh prices / drop services that were removed
    api('/services', { timeout: 20000 }).then(all => { const m = new Map(all.map(s => [s.id, s])); const cur = cart.get(); const next = cur.filter(i => m.has(i.id)).map(i => ({ ...i, title: m.get(i.id).title, price: m.get(i.id).price, note: m.get(i.id).price_note })); if (JSON.stringify(cur) !== JSON.stringify(next)) { cart.set(next); draw(); if (next.length < cur.length) toast('Some services are no longer available and were removed.', 'err'); } }).catch(() => { });
    try { const sv = JSON.parse(localStorage.getItem('rpc_cust') || '{}'); ['name', 'phone', 'address', 'pincode'].forEach(k => { if (sv[k]) form.elements[k].value = sv[k]; }); } catch { }
    form.addEventListener('submit', async e => {
      e.preventDefault(); err.hidden = true;
      const f = Object.fromEntries(new FormData(form)); const phone = f.phone.replace(/\D/g, '').slice(-10);
      if (!/^[6-9]\d{9}$/.test(phone)) { err.textContent = 'Enter a valid 10-digit mobile number.'; err.hidden = false; form.elements.phone.focus(); return; }
      const customer = { name: f.name.trim(), phone, email: f.email.trim(), address: f.address.trim(), pincode: f.pincode.trim(), date: f.date, slot: f.slot, notes: f.notes.trim() };
      try { localStorage.setItem('rpc_cust', JSON.stringify({ name: customer.name, phone, address: customer.address, pincode: customer.pincode })); } catch { }
      const items = cart.get(); btn.disabled = true; const old = btn.innerHTML; btn.innerHTML = '<span class="spinner"></span> Saving your request…';
      try {
        const r = await api('/bookings', { method: 'POST', body: { customer, items: items.map(i => ({ id: i.id, qty: i.qty })) } });
        sessionStorage.setItem('rpc_last', JSON.stringify({ ref: r.ref, total: r.total, url: r.whatsappUrl, fresh: 1 }));
        cart.clear(); location.href = '/thank-you.html';
      } catch (ex) {
        if (/reach the server|too long/.test(ex.message)) { // server down: never lose the customer, send straight to WhatsApp
          const url = waLink(waText('', customer, items, cart.total()));
          sessionStorage.setItem('rpc_last', JSON.stringify({ ref: '', total: cart.total(), url, fresh: 1 }));
          cart.clear(); location.href = '/thank-you.html';
        } else { err.textContent = ex.message; err.hidden = false; btn.disabled = false; btn.innerHTML = old; }
      }
    });
  }

  if (page === 'thanks') {
    let d = null; try { d = JSON.parse(sessionStorage.getItem('rpc_last')); } catch { }
    if (!d) { $('#tyNone').hidden = false; } else {
      $('#tyBox').hidden = false; if (d.ref) { $('#tyRef').textContent = d.ref; $('#tyRefWrap').hidden = false; }
      $('#tyWa').href = d.url;
      if (d.fresh) { d.fresh = 0; sessionStorage.setItem('rpc_last', JSON.stringify(d)); setTimeout(() => { location.href = d.url; }, 1800); }
    }
  }

  /* ---------- faq / contact ---------- */
  if (page === 'faq') api('/faqs').then(r => { $('#faqs').innerHTML = r.map(f => `<details class="rv"><summary>${esc(f.question)}</summary><p>${esc(f.answer)}</p></details>`).join('') || '<div class="empty">No questions yet.</div>'; window.RPCMotion && RPCMotion.reveal(); }).catch(e => $('#faqs').innerHTML = `<div class="empty">${esc(e.message)}</div>`);

  const submitForm = (form, run, okMsg) => form.addEventListener('submit', async e => {
    e.preventDefault(); const msg = $('.alert', form), b = $('button[type=submit]', form), old = b.textContent;
    msg.hidden = true; b.disabled = true; b.textContent = 'Please wait…';
    try { await run(Object.fromEntries(new FormData(form))); if (okMsg) { msg.className = 'alert ok'; msg.textContent = okMsg; msg.hidden = false; form.reset(); } }
    catch (ex) { msg.className = 'alert err'; msg.textContent = ex.message; msg.hidden = false; }
    b.disabled = false; b.textContent = old;
  });
  if (page === 'contact') submitForm($('#contactForm'), d => api('/contact', { method: 'POST', body: d }), 'Thank you. Your message has been sent and we will get back to you soon.');
})();
