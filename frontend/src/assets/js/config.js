/* ============================================================
   RPC Enterprises – frontend configuration
   Same server serves site + API, so API_BASE stays '/api'.
   ============================================================ */
window.RPC_CONFIG = {
  // Backend URL (Render / Hostinger). Must end with /api
  API_BASE: '/api',

  BUSINESS: 'RPC Enterprises',
  PHONE: '9326574312',            // shown on the site
  WHATSAPP_NUMBER: '919326574312', // country code + number, digits only

  // ---- AC animation frames ----
  // The shipped frame sets (src/assets/frames/desktop and /mobile) hold every 2nd frame of the original 272-frame video,
  // renamed f001..f136. Full sets are kept in frames-full-backup/ at the project root.
  FRAMES: {
    desktopPath: '/assets/frames/desktop/',  // 1280x720 frames
    mobilePath: '/assets/frames/mobile/',    // 768x432 frames (used on screens <= mobileBreakpoint)
    mobileBreakpoint: 860,
    prefix: 'f',
    digits: 3,
    ext: 'webp',
    count: 136,      // frames shipped per set
    stride: 2,       // each shipped frame = every 2nd source frame
    source: 272,     // frames in the original video
    holdFrame: 184,  // source frame where the AC is fully exploded
    closedFrame: 70, // source frame of the closed close-up (poster for reduced-motion)
    version: 3,      // bump when frames change so phones drop old cached copies
    preload: 10
  }
};
