// Netlify runs this on every publish. It copies the site to dist/ and writes the text from
// _data/content.json into the pages, so search engines and AI tools can read it without running scripts.
import { cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

const SITE = 'https://bvgmurbad.org';
const SKIP = new Set(['.git', '.gitignore', '.netlify', 'build.mjs', 'dist', 'netlify.toml', 'node_modules']);
const data = JSON.parse(readFileSync('_data/content.json', 'utf8'));
const get = path => path.split('.').reduce((o, k) => o?.[k], data);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const lists = {
  times: () => data.academics.daily_schedule.map(i => `<li><b>${esc(i.time)}</b><span>${esc(i.activity)}</span></li>`),
  day: () => data.academics.daily_schedule.map(i => `<li><b>${esc(i.time)}: ${esc(i.activity)}</b> ${esc(i.note)}</li>`),
  team: () => data.about.team_members.map(m => {
    const initials = m.name.replace(/^(HG|HH|Bhakt)\s+/, '').split(' ').slice(0, 2).map(w => w[0]).join('');
    const face = m.photo
      ? `<img class="face" src="${esc(m.photo)}" alt="${esc(m.name)}" loading="lazy">`
      : `<span class="face initials" aria-hidden="true">${esc(initials)}</span>`;
    return `<li>${face}<div><h3>${esc(m.name)}</h3><p class="soft">${esc(m.description)}</p></div></li>`;
  }),
  projects: () => data.projects.projects.map(p => {
    const title = esc(p.title.replace(/^\d+\.\s*/, ''));
    return `<li><figure><img src="${esc(p.image)}" alt="${title}" loading="lazy"></figure><h3>${title}</h3><p class="soft">${esc(p.description)}</p><a class="more" href="/donate.html" aria-label="Support ${title}">Support this seva</a></li>`;
  }),
  steps: () => data.admissions.steps.map(s => `<li><h3>${esc(s.title)}</h3><p class="soft">${esc(s.text)}</p></li>`),
  faqs: () => data.admissions.faqs.map(f => `<div><h3>${esc(f.q)}</h3><p class="soft">${esc(f.a)}</p></div>`),
  seva: () => data.donate.seva_options.map(s => `<li><h3>${esc(s.title)}</h3><p class="soft">${esc(s.desc)}</p></li>`)
};

function fill(html) {
  const setAttr = (attr, name) => {
    html = html.replace(new RegExp(`<[^>]*\\s${attr}="([^"]+)"[^>]*>`, 'g'), (tag, path) => {
      const value = get(path);
      return value ? tag.replace(new RegExp(`\\s${name}="[^"]*"`), () => ` ${name}="${esc(value)}"`) : tag;
    });
  };
  setAttr('data-src', 'src');
  setAttr('data-href', 'href');
  html = html.replace(/(<(\w+)[^>]*\sdata-text="([^"]+)"[^>]*>)[^<]*(<\/\2>)/g,
    (all, open, tag, path, close) => get(path) ? open + esc(get(path)) + close : all);
  return html.replace(/(<(\w+)[^>]*\sdata-list="(\w+)"[^>]*>)\s*(<\/\2>)/g,
    (all, open, tag, name, close) => open + lists[name]().join('\n') + close);
}

// Facts about the school in the form search engines read (schema.org). Keep them the same as the visible pages.
function schoolFacts() {
  const g = data.global;
  const facts = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: 'BVG Murbad', alternateName: 'Bhaktivedanta Vidyabhavan Gurukula', publisher: { '@id': `${SITE}/#school` } },
      {
        '@type': 'School',
        '@id': `${SITE}/#school`,
        name: 'Bhaktivedanta Vidyabhavan Gurukula',
        alternateName: ['BVG Murbad', 'Bhaktivedanta Vidyabhavan Gurukul'],
        description: 'A Gurukula in Murbad, Maharashtra, where children learn Vedic scripture alongside modern studies, cow care and farming. No tuition fees.',
        url: `${SITE}/`,
        logo: `${SITE}/images/logo.png`,
        image: `${SITE}/images/share-preview.jpg`,
        telephone: g.contact_phone.split('/').map(s => s.trim()),
        address: { '@type': 'PostalAddress', streetAddress: g.footer_address, addressCountry: 'IN' },
        hasMap: 'https://www.google.com/maps?cid=13828572181146239415',
        sameAs: [g.facebook_link, g.instagram_link, g.youtube_link].filter(Boolean)
      }
    ]
  };
  return `<script type="application/ld+json">${JSON.stringify(facts).replace(/</g, '\\u003c')}</script>\n`;
}

rmSync('dist', { recursive: true, force: true });
for (const name of readdirSync('.')) if (!SKIP.has(name)) cpSync(name, `dist/${name}`, { recursive: true });

const urls = [];
for (const name of readdirSync('.').filter(n => n.endsWith('.html')).sort()) {
  let html = fill(readFileSync(name, 'utf8'));
  if (name === 'index.html') html = html.replace('</head>', () => `    ${schoolFacts()}</head>`);
  if (/data-list="\w+"[^>]*><\//.test(html)) throw new Error(`${name}: a list was left empty`);
  writeFileSync(`dist/${name}`, html);
  if (!html.includes('name="robots" content="noindex"')) urls.push(/rel="canonical" href="([^"]+)"/.exec(html)[1]);
}
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${u}</loc></url>`).join('\n')}
</urlset>
`);
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`Built ${urls.length} pages for search:\n${urls.join('\n')}`);
