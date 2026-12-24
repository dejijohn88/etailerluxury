#!/usr/bin/env node
/*
 * Etailer Luxury — static site builder (zero dependencies).
 *
 *   node build.js          -> builds ./dist
 *
 * Each file in src/pages/ starts with a meta block:
 *   <!--meta {"title": "...", "description": "...", "path": "/about", "nav": "about"} -->
 * followed by the page body. The builder wraps it in the shared layout
 * (src/partials/head.html, header.html, footer.html), expands tokens and
 * writes clean URLs (dist/about/index.html).
 *
 * Tokens:
 *   {{site.some.key}}   value from content/site.json (HTML-escaped)
 *   {{> partial}}       contents of src/partials/partial.html
 *   {{brands:grid}} {{brands:inline}} {{categories}} {{faq}} {{testimonials}} {{year}} {{whatsapp:chat}}
 *   {{photo:key}}       responsive <img> for an entry in content/photos.json
 *   {{#if site.key}} ... {{/if}}  include block only when the value is non-empty
 *
 * Any unresolved token fails the build — nothing ships with a broken placeholder.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'dist');

const readJSON = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const site = readJSON('content/site.json');
const brandsData = readJSON('content/brands.json');
const faqData = readJSON('content/faq.json');
const testimonialsData = readJSON('content/testimonials.json');
const photos = readJSON('content/photos.json').photos;

const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

function lookup(key) {
  const val = key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), { site });
  return val;
}

function partial(name) {
  const p = path.join(SRC, 'partials', `${name}.html`);
  if (!fs.existsSync(p)) throw new Error(`Missing partial: ${name}`);
  return fs.readFileSync(p, 'utf8');
}

const activeBrands = brandsData.brands.filter((b) => b.active);

const generators = {
  'brands:inline': () => activeBrands
    .map((b) => `<li>${esc(b.name)}</li>`).join('\n'),
  'brands:grid': () => activeBrands
    .map((b, i) => `<li class="brand-tile" id="${esc(b.slug)}"><span class="brand-tile__num">${String(i + 1).padStart(2, '0')}</span><span class="brand-tile__name">${esc(b.name)}</span></li>`).join('\n'),
  categories: () => brandsData.categories
    .map((c) => `<li>${esc(c)}</li>`).join('\n'),
  faq: () => {
    const groups = {};
    faqData.faqs.forEach((f) => { (groups[f.category] ||= []).push(f); });
    return Object.entries(groups).map(([cat, items]) => `
      <div class="faq-group">
        <h2 class="faq-group__title">${esc(cat)}</h2>
        ${items.map((f) => `
        <details class="faq-item">
          <summary><span>${esc(f.q)}</span><span class="faq-item__icon" aria-hidden="true"></span></summary>
          <div class="faq-item__body"><p>${esc(f.a)}</p></div>
        </details>`).join('')}
      </div>`).join('\n');
  },
  faqSchema: () => JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqData.faqs.map((f) => ({
      '@type': 'Question', name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  }),
  'whatsapp:chat': () => {
    if (!site.whatsapp) throw new Error('site.whatsapp is empty but {{whatsapp:chat}} is used');
    return esc(site.whatsapp_message ? `${site.whatsapp}?text=${encodeURIComponent(site.whatsapp_message)}` : site.whatsapp);
  },
  testimonials: () => testimonialsData.testimonials.map((t) => {
    if (!['instagram', 'whatsapp'].includes(t.source)) throw new Error(`Unknown testimonial source: ${t.source}`);
    const quote = esc(t.quote).replace(/@shopetailerluxury/g, '<span class="testimonial__mention">@shopetailerluxury</span>');
    const via = t.source === 'instagram' ? 'via Instagram' : 'via WhatsApp';
    return `<figure class="testimonial reveal"><span class="testimonial__mark" aria-hidden="true">&ldquo;</span><blockquote><p>${quote}</p></blockquote><figcaption><span class="testimonial__name">${esc(t.name)}</span><span class="testimonial__via">${via}</span></figcaption></figure>`;
  }).join('\n'),
  year: () => String(new Date().getFullYear()),
};

function photoTag(key) {
  const p = photos[key];
  if (!p) throw new Error(`Unknown photo: ${key}`);
  const w = [...p.widths].sort((a, b) => a - b);
  for (const width of w) {
    const f = path.join(ROOT, 'assets/img/photos', `${p.file}-${width}.webp`);
    if (!fs.existsSync(f)) throw new Error(`Missing photo file: ${f}`);
  }
  const url = (width) => `/assets/img/photos/${p.file}-${width}.webp`;
  const h = Math.round((w[0] * p.ratio[1]) / p.ratio[0]);
  const load = p.eager ? 'fetchpriority="high"' : 'loading="lazy"';
  return `<img src="${url(w[0])}" srcset="${w.map((x) => `${url(x)} ${x}w`).join(', ')}" sizes="${esc(p.sizes)}" width="${w[0]}" height="${h}" alt="${esc(p.alt)}" ${load} decoding="async">`;
}

function render(tpl, depth = 0) {
  if (depth > 10) throw new Error('Partial recursion too deep');
  // partials first (they may contain other tokens)
  tpl = tpl.replace(/\{\{>\s*([\w-]+)\s*\}\}/g, (_, n) => render(partial(n), depth + 1));
  // conditionals
  tpl = tpl.replace(/\{\{#if\s+([\w.]+)\s*\}\}([\s\S]*?)\{\{\/if\}\}/g, (_, key, body) => {
    const v = lookup(key);
    return v ? body : '';
  });
  // site values
  tpl = tpl.replace(/\{\{\s*(site\.[\w.]+)\s*\}\}/g, (m, key) => {
    const v = lookup(key);
    if (v === undefined || typeof v === 'object') throw new Error(`Unknown site key: ${key}`);
    return esc(v);
  });
  // generators
  tpl = tpl.replace(/\{\{\s*([\w:-]+)\s*\}\}/g, (m, key) => {
    if (key.startsWith('photo:')) return photoTag(key.slice(6));
    if (!generators[key]) throw new Error(`Unknown token: ${m}`);
    return generators[key]();
  });
  return tpl;
}

function parsePage(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const m = raw.match(/^<!--meta\s+([\s\S]*?)-->\s*/);
  if (!m) throw new Error(`Missing <!--meta --> block in ${file}`);
  const meta = JSON.parse(m[1]);
  for (const k of ['title', 'description', 'path']) {
    if (!meta[k]) throw new Error(`Page ${file} missing meta.${k}`);
  }
  return { meta, body: raw.slice(m[0].length) };
}

function layout({ meta, body }) {
  const canonical = site.domain + (meta.path === '/' ? '/' : meta.path);
  const navMark = (key) => (meta.nav === key ? ' aria-current="page"' : '');
  let html = render(partial('layout'));
  const headExtra = meta.schema ? `<script type="application/ld+json">${render(`{{${meta.schema}}}`)}</script>` : '';
  const main = render(body);
  // function replacements so `$` sequences in content are never interpreted
  html = html
    .replace('%%TITLE%%', () => esc(meta.title))
    .replace(/%%DESCRIPTION%%/g, () => esc(meta.description))
    .replace(/%%OG_TITLE%%/g, () => esc(meta.title))
    .replace(/%%CANONICAL%%/g, () => esc(canonical))
    .replace('%%ROBOTS%%', () => (meta.noindex ? 'noindex, follow' : 'index, follow'))
    .replace('%%HEAD_EXTRA%%', () => headExtra)
    .replace('%%BODY_CLASS%%', () => esc(meta.bodyClass || ''))
    .replace('%%MAIN%%', () => main)
    .replace(/%%NAV_(\w+)%%/g, (_, k) => navMark(k.toLowerCase()));
  if (/%%[A-Z_]+%%/.test(html)) throw new Error(`Unresolved layout token in ${meta.path}: ${html.match(/%%[A-Z_]+%%/)[0]}`);
  if (/\{\{[^}]*\}\}/.test(html)) throw new Error(`Unresolved token in ${meta.path}: ${html.match(/\{\{[^}]*\}\}/)[0]}`);
  return html;
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const s = path.join(from, entry.name);
    const d = path.join(to, entry.name);
    entry.isDirectory() ? copyDir(s, d) : fs.copyFileSync(s, d);
  }
}

// ---- build ----
// Empty dist/ in place (keeps the folder itself, so a running preview server survives rebuilds)
fs.mkdirSync(OUT, { recursive: true });
for (const entry of fs.readdirSync(OUT)) fs.rmSync(path.join(OUT, entry), { recursive: true, force: true });
copyDir(path.join(ROOT, 'assets'), path.join(OUT, 'assets'));
// Standalone pages (no site header or footer), copied as they are: static/deals -> /deals
copyDir(path.join(ROOT, 'static'), OUT);

// Cache-busting: append a short content hash to the CSS/JS links, so every
// browser fetches the new file as soon as it changes (no stale styles after an update).
const assetHash = (rel) => crypto.createHash('sha1').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex').slice(0, 10);
const VERSIONED = ['assets/css/styles.css', 'assets/js/main.js'].map((rel) => [`/${rel}"`, `/${rel}?v=${assetHash(rel)}"`]);
const versionAssets = (html) => VERSIONED.reduce((h, [from, to]) => h.split(from).join(to), html);

const pages = fs.readdirSync(path.join(SRC, 'pages')).filter((f) => f.endsWith('.html'));
const sitemap = [];
for (const f of pages) {
  const page = parsePage(path.join(SRC, 'pages', f));
  const html = versionAssets(layout(page));
  const p = page.meta.path;
  const outFile = p === '/' ? path.join(OUT, 'index.html')
    : p === '/404' ? path.join(OUT, '404.html')
      : path.join(OUT, p.replace(/^\//, ''), 'index.html');
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, html);
  if (!page.meta.noindex) sitemap.push(p);
  console.log(`  built ${p}`);
}

const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
    sitemap.sort().map((p) => `  <url><loc>${site.domain}${p === '/' ? '/' : p}</loc><lastmod>${today}</lastmod></url>`).join('\n')
  }\n</urlset>\n`);
fs.writeFileSync(path.join(OUT, 'robots.txt'),
  `User-agent: *\nAllow: /\n\nSitemap: ${site.domain}/sitemap.xml\n`);

console.log(`\nBuilt ${pages.length} pages -> dist/`);
