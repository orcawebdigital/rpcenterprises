/* Tiny static-site builder: injects shared partials into every page, writes ./dist
   Usage: npm run build     (optional env: API_BASE, SITE_URL) */
try { require('dotenv').config(); } catch (e) {}
const fs = require('fs');
const path = require('path');
const SRC = path.join(__dirname, '../src'), OUT = path.join(__dirname, '../../public');

const partial = n => fs.readFileSync(path.join(SRC, 'partials', n + '.html'), 'utf8');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? (e.name === 'partials' ? [] : walk(path.join(d, e.name))) : [path.join(d, e.name)]);

fs.rmSync(OUT, { recursive: true, force: true });
const pages = [];
for (const f of walk(SRC)) {
  const rel = path.relative(SRC, f), dest = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (!f.endsWith('.html')) { fs.copyFileSync(f, dest); continue; }
  let html = fs.readFileSync(f, 'utf8');
  let active = '';
  html = html.replace(/<!--#(\w+)((?:\s+\w+="[^"]*")*)\s*-->/g, (m, name, attrs) => {
    const a = {}; attrs.replace(/(\w+)="([^"]*)"/g, (x, k, v) => (a[k] = v));
    if (a.active) active = a.active;
    return partial(name).replace(/{{(\w+)}}/g, (x, k) => a[k] ?? '');
  });
  if (active) html = html.replace(/(<a class="nl" data-nav="(\w+)")/g, (m, all, n) => n === active ? all + ' aria-current="page"' : all);
  fs.writeFileSync(dest, html);
  if (!rel.startsWith('admin') && !/404|thank-you/.test(rel)) pages.push(rel === 'index.html' ? '' : rel);
}
if (process.env.API_BASE) {
  const p = path.join(OUT, 'assets/js/config.js');
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/API_BASE:\s*'[^']*'/, `API_BASE: '${process.env.API_BASE.replace(/\/$/, '')}'`));
  console.log('API_BASE set to', process.env.API_BASE);
}
const site = (process.env.SITE_URL || '').replace(/\/$/, '');
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nDisallow: /admin/\n${site ? 'Sitemap: ' + site + '/sitemap.xml\n' : ''}`);
if (site) fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(p => `<url><loc>${site}/${p}</loc></url>`).join('\n')}\n</urlset>`);
console.log('Built', pages.length, 'public pages ->', OUT);
