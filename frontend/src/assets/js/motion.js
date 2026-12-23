/* Scroll motion: reveal-on-scroll and the pinned, sideways "Popular services" strip */
(function () {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  let io = null, hsOff = null;

  function reveal() {
    if (io) io.disconnect();
    const els = $$('.rv:not(.in)');
    if (reduced || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
    document.documentElement.classList.add('rv-ready');
    els.forEach(e => { const sib = [...e.parentElement.children].filter(c => c.classList.contains('rv')); e.style.setProperty('--d', (Math.min(sib.indexOf(e), 5) * 0.08).toFixed(2) + 's'); });
    io = new IntersectionObserver(list => list.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    els.forEach(e => io.observe(e));
  }

  /* pinned horizontal strip: vertical scroll slides the cards sideways */
  function hscroll() {
    if (hsOff) { hsOff(); hsOff = null; }
    const sec = $('#hs'); if (!sec) return;
    const sticky = $('.hs-sticky', sec), track = $('#featured'), cnt = $('#hsCount'), bar = $('.hs-bar i', sec);
    if (reduced) { sec.classList.add('is-static'); return; }
    const tiles = () => $$('.tile', track);
    let travel = 0, span = 1, pc = 0, pg = 0, raf = 0, lastT = 0;
    function layout() {
      const hdr = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hdr')) || 72;
      travel = Math.max(0, track.scrollWidth - innerWidth);
      span = travel * 1.1;
      sec.style.height = (sticky.offsetHeight + span) + 'px';
      measure(hdr);
    }
    function measure(hdr) {
      hdr = hdr || parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hdr')) || 72;
      const r = sec.getBoundingClientRect();
      pg = span > 0 ? Math.min(Math.max((hdr - r.top) / span, 0), 1) : 0;
      loop();
    }
    function loop() { if (!raf) { lastT = 0; raf = requestAnimationFrame(frame); } }
    function frame(t) {
      raf = 0; const dt = lastT ? Math.min(t - lastT, 64) : 16; lastT = t;
      pc += (pg - pc) * (1 - Math.exp(-dt / 110)); if (Math.abs(pg - pc) < 0.0005) pc = pg;
      track.style.transform = `translate3d(${(-pc * travel).toFixed(1)}px,0,0)`;
      const ts = tiles(), mid = innerWidth / 2; let near = 0, best = 1e9, bestAll = 1e9, onIdx = -1;
      ts.forEach((el, i) => {
        const dx = el.offsetLeft - pc * travel + el.offsetWidth / 2 - mid, s = dx / innerWidth, d = Math.min(Math.abs(s), 1);
        el.style.opacity = (1 - d * 0.55).toFixed(3);
        el.style.transform = `translate3d(0,${(d * 34).toFixed(1)}px,0) rotateY(${(-s * 22).toFixed(2)}deg) scale(${(1 - d * 0.08).toFixed(3)})`;
        if (d < bestAll) { bestAll = d; onIdx = i; }
        if (d < best && !el.classList.contains('tile-all')) { best = d; near = i; }
      });
      ts.forEach((el, i) => el.classList.toggle('is-on', i === onIdx && bestAll < 0.2));
      sec.style.setProperty('--gx', (-pc * travel * 0.18).toFixed(1) + 'px');
      const n = ts.filter(e => !e.classList.contains('tile-all')).length;
      if (cnt && n) cnt.textContent = String(near + 1).padStart(2, '0') + ' / ' + String(n).padStart(2, '0');
      if (bar) bar.style.transform = `scaleX(${pc})`;
      if (pc !== pg) raf = requestAnimationFrame(frame);
    }
    const onScroll = () => measure(), onResize = () => layout();
    addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onResize);
    // keyboard focus on an off-screen card: scroll the page so the card slides into view
    const onFocus = e => { const el = e.target.closest('.tile'); if (!el || !travel) return; const want = Math.min(Math.max((el.offsetLeft + el.offsetWidth / 2 - innerWidth / 2) / travel, 0), 1); const top = sec.getBoundingClientRect().top + scrollY; scrollTo({ top: top - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hdr')) || 72) + want * span, behavior: 'smooth' }); };
    track.addEventListener('focusin', onFocus);
    layout();
    hsOff = () => { removeEventListener('scroll', onScroll); removeEventListener('resize', onResize); track.removeEventListener('focusin', onFocus); cancelAnimationFrame(raf); raf = 0; };
  }

  /* section intro: heading words rise, cards slide in once the section is on screen */
  function intro() {
    const sec = $('#hs'); if (!sec || reduced || sec.classList.contains('hs-ready')) return;
    const h = $('.hs-head h2', sec);
    if (h) { h.setAttribute('aria-label', h.textContent); h.innerHTML = h.textContent.trim().split(/\s+/).map((w, i) => `<span class="w" aria-hidden="true" style="--i:${i}"><i>${w}</i></span>`).join(' '); }
    sec.classList.add('hs-ready');
    if (!('IntersectionObserver' in window)) { sec.classList.add('hs-in'); return; }
    new IntersectionObserver((l, o) => { if (l[0].isIntersecting) { sec.classList.add('hs-in'); o.disconnect(); } }, { threshold: 0.35 }).observe($('.hs-sticky', sec));
  }

  function init() { reveal(); intro(); hscroll(); }
  window.RPCMotion = { init, reveal, hscroll };
  document.addEventListener('DOMContentLoaded', init);
})();
