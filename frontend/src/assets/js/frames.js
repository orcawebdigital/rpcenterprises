/* Frame sequence store + scroll-driven hero.
   The AC video was exported as frames. The hero plays it forward as you scroll: room -> close-up -> AC opens up ->
   parts are tested -> AC closes completely and the camera pulls back to the room. The text steps follow the same
   frames, so each message appears while its part of the video is on screen.
   Mobile-safe: frames are loaded closest-to-the-scroll-position first (a sparse pass first so the animation never
   stalls on a fast flick), and low-memory / data-saver phones only load the sparse pass. */
(function () {
  const F = window.RPC_CONFIG.FRAMES;
  const mobile = matchMedia(`(max-width:${F.mobileBreakpoint}px)`).matches;
  const base = mobile ? F.mobilePath : F.desktopPath;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const net = navigator.connection || {};
  const saveData = !!net.saveData || /(^|-)(2g|3g)$/.test(net.effectiveType || '');
  const lowMem = saveData || (navigator.deviceMemory && navigator.deviceMemory <= 2);
  const url = F.urlFn || (i => base + F.prefix + String(i).padStart(F.digits, '0') + '.' + F.ext + (F.version ? '?v=' + F.version : ''));

  /* source frame number (1..F.source, as numbered in the original video) -> frame in the files we ship */
  const STRIDE = F.stride || 1, COUNT = F.count;
  const toFrame = n => Math.min(COUNT, Math.max(1, (n - 1) / STRIDE + 1));
  const OPEN = Math.round(toFrame(F.holdFrame || 184)), POSTER = Math.round(toFrame(F.closedFrame || 70));

  /* ---- hero path: scroll progress (0-1) -> frame number and zoom ---- */
  const PATH = [[0, 1], [0.95, COUNT], [1, COUNT]];                      // [progress, frame]
  const ZOOM = [[0, 1.05], [0.2, 1.0], [1, 1.0]];                        // [progress, zoom]
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => { const s = t * t * (3 - 2 * t); return t * 0.6 + s * 0.4; };   // mostly linear, soft start and end
  function through(tbl, p) {
    for (let i = 1; i < tbl.length; i++) if (p <= tbl[i][0]) { const [p0, v0] = tbl[i - 1], [p1, v1] = tbl[i]; return lerp(v0, v1, (p - p0) / (p1 - p0 || 1)); }
    return tbl[tbl.length - 1][1];
  }
  const smoothPath = p => {
    for (let i = 1; i < PATH.length; i++) if (p <= PATH[i][0]) { const [p0, v0] = PATH[i - 1], [p1, v1] = PATH[i]; return lerp(v0, v1, ease((p - p0) / (p1 - p0 || 1))); }
    return PATH[PATH.length - 1][1];
  };
  function progressFor(frame) {                                          // inverse of smoothPath (it only ever increases)
    let lo = 0, hi = 1; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; smoothPath(m) < frame ? lo = m : hi = m; } return (lo + hi) / 2;
  }

  /* ---- store: closest-to-need first; odd frames (sparse pass) before the rest ---- */
  const imgs = new Array(COUNT + 1), state = new Array(COUNT + 1).fill(0); // 0 idle, 1 loading, 2 done/failed
  const pass0 = [], passA = [], passB = [];          // coarse (every 8th) -> every 2nd -> the rest, so even a slow 3G phone has the whole animation early
  for (let i = 1; i <= COUNT; i++) ((i - 1) % 8 === 0 || i === COUNT ? pass0 : i % 2 === 1 ? passA : passB).push(i);
  if (lowMem) passB.length = 0;
  let need = 1, active = 0, started = false;
  const MAXLOAD = mobile ? 4 : 6, waiters = [];
  function take(list) {
    if (!list.length) return 0;
    let bi = 0, bd = 1e9; for (let k = 0; k < list.length; k++) { const d = Math.abs(list[k] - need); if (d < bd) { bd = d; bi = k; } }
    return list.splice(bi, 1)[0];
  }
  function pump() {
    while (started && active < MAXLOAD) {
      const i = take(pass0) || take(passA) || take(passB); if (!i) break;
      state[i] = 1; active++;
      const im = new Image(); im.decoding = 'async';
      im.onload = () => { imgs[i] = im; (im.decode ? im.decode().catch(() => { }) : Promise.resolve()).then(() => done(i)); };
      im.onerror = () => done(i);
      im.src = url(i);
    }
  }
  function done(i) { state[i] = 2; active--; waiters.slice().forEach(w => w()); pump(); }
  function ensure(n) { if (n) need = n; started = true; pump(); }
  function nearest(i) { for (let k = i; k >= 1; k--) if (imgs[k]) return imgs[k]; return null; }
  function when(fn) { waiters.push(fn); return () => waiters.splice(waiters.indexOf(fn), 1); }

  /* ---- canvas: cover-fit, blends two neighbouring frames for sub-frame smoothness ---- */
  function makeCanvas(canvas) {
    const ctx = canvas.getContext('2d', { alpha: false });
    let last = -1, lastZoom = 1;
    function size() {
      const dpr = Math.min(devicePixelRatio || 1, 2), r = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; if (last >= 0) draw(last, lastZoom); }
    }
    function place(im, z) {
      const cw = canvas.width, ch = canvas.height, s = Math.max(cw / im.naturalWidth, ch / im.naturalHeight) * z;
      const w = im.naturalWidth * s, h = im.naturalHeight * s;
      ctx.drawImage(im, (cw - w) / 2, (ch - h) / 2, w, h);
    }
    function draw(f, z) {
      z = z || 1; const lo = Math.floor(f), a = nearest(lo); if (!a) return false;
      const frac = f - lo, b = frac > 0.02 ? nearest(Math.min(lo + 1, COUNT)) : null;
      ctx.fillStyle = '#0c1424'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingQuality = mobile ? 'medium' : 'high';
      place(a, z);
      if (b && b !== a) { ctx.globalAlpha = frac; place(b, z); ctx.globalAlpha = 1; }
      last = f; lastZoom = z; canvas.classList.add('ready'); return true;
    }
    new ResizeObserver(size).observe(canvas); size();
    return { draw, size, get last() { return last; } };
  }

  /* ---- scroll hero ---- */
  function scrub() {
    const sec = document.getElementById('scrub'); if (!sec) return;
    const canvas = document.getElementById('scrubCanvas'), cv = makeCanvas(canvas), stick = sec.querySelector('.scrub-sticky');
    const steps = [...sec.querySelectorAll('.step')], bar = sec.querySelector('.scrub-bar i');

    if (reduced) { sec.classList.add('is-static'); ensure(OPEN); when(() => { cv.draw(OPEN, 1); }); steps.forEach(s => s.classList.add('on')); return; }

    // each text step is centred on the middle of its own stretch of video frames (data-from / data-to are source frame numbers)
    const stepAt = steps.map((s, i) => {
      if (!i) return 0;
      const a = +s.dataset.from, b = +s.dataset.to; if (!a || !b) return i / (steps.length - 1) * 0.9;
      return progressFor(toFrame((a + b) / 2));
    });

    let pc = 0, pg = 0, raf = 0, near = false, lastT = 0;
    new IntersectionObserver(([e]) => {
      near = e.isIntersecting;
      if (near) { measure(); ensure(Math.round(smoothPath(pg))); loop(); }
    }, { rootMargin: '600px 0px' }).observe(sec);
    when(() => near && !raf && loop());

    function measure() {
      const r = sec.getBoundingClientRect(), total = sec.offsetHeight - stick.offsetHeight;   // sticky height is stable even when the phone's address bar moves
      pg = Math.min(Math.max(-r.top / Math.max(total, 1), 0), 1);
      need = Math.max(1, Math.round(smoothPath(pg)));
    }
    addEventListener('scroll', () => { if (near) { measure(); loop(); } }, { passive: true });
    addEventListener('resize', () => near && measure());
    addEventListener('orientationchange', () => setTimeout(() => { cv.size(); near && measure(); loop(); }, 250));
    function loop() { if (!raf) { lastT = 0; raf = requestAnimationFrame(frame); } }
    function frame(t) {
      raf = 0;
      const dt = lastT ? Math.min(t - lastT, 64) : 16; lastT = t;
      pc += (pg - pc) * (1 - Math.exp(-dt / 120));                       // time-based damping: same feel at 60 and 120 Hz
      if (Math.abs(pg - pc) < 0.0003) pc = pg;
      cv.draw(smoothPath(pc), through(ZOOM, pc));
      // text track: each step slides up through the frame as its moment passes
      let t0 = 0; for (let i = 0; i < stepAt.length - 1; i++) if (pc >= stepAt[i]) t0 = i + (pc - stepAt[i]) / (stepAt[i + 1] - stepAt[i]);
      t0 = Math.min(t0, steps.length - 1);
      steps.forEach((s, k) => {
        const d = k - t0, a = Math.max(0, 1 - Math.abs(d) * 1.35);
        s.style.opacity = a.toFixed(3);
        s.style.transform = `translate3d(0,${(d * 70).toFixed(1)}px,0)`;
        s.style.pointerEvents = Math.abs(d) < 0.45 ? 'auto' : 'none';
      });
      if (bar) bar.style.transform = `scaleX(${pc})`;
      if (pc !== pg) raf = requestAnimationFrame(frame);
    }
  }

  document.addEventListener('DOMContentLoaded', scrub);
  window.RPCFrames = { ensure, url };
})();
