// Runs after `vite build`. Guide pages in public/guides/<slug>/ come from the guide generator (adsense-kit/profitcalc-guides/build.py);
// this step adds what that generator does not write: search title, short answer, FAQPage JSON-LD taken from the visible FAQ,
// social image, analytics, disclosed Amazon links. It also gives every static page analytics and writes sitemap.xml from the files on disk.
// Then it checks internal links, canonicals and key files, and fails the build on any problem. Safe to run twice.
import fs from 'node:fs';
import path from 'node:path';

const dist = process.env.DIST_DIR ? path.resolve(process.env.DIST_DIR) : path.resolve(import.meta.dirname, '..', 'dist');
const SITE = 'https://profitcalc.tech';
const MODIFIED = '2026-12-24';
const HOME_MODIFIED = '2026-12-25';
const GA = `<script async src="https://www.googletagmanager.com/gtag/js?id=G-EP1ND9DJNG"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-EP1ND9DJNG');</script>`;
const CLICK = `<script>document.addEventListener("click",function(e){var a=e.target&&e.target.closest?e.target.closest("a[data-affiliate-link]"):null;if(!a||typeof gtag!=="function")return;gtag("event","affiliate_click",{merchant:"amazon",placement:a.getAttribute("data-placement")||"guide",destination_host:a.hostname,page_path:location.pathname});},{capture:true});</script>`;

// desc: search description when the generator's is too vague. more: guides with few internal links, added to "Related guides".
// modified: set only when that page's content really changed; otherwise MODIFIED applies.
// answer: one or two sentences a reader (or an answer engine) can quote without the rest of the page.
const GUIDES = {
  'roi-formula': { title: 'ROI Formula: How to Calculate Return on Investment', answer: 'ROI (%) = (final value − initial cost) ÷ initial cost × 100. For example, buying for $1,200 and selling for $1,500 is a $300 profit and an ROI of 25% before fees.' },
  'crypto-futures-profit-formula': { modified: '2026-12-25', desc: 'The crypto futures profit formula in five steps: position size, quantity, gross PnL, fees and net profit. Worked $1,000 example at 10×, plus a losing trade.', more: ['break-even-price', 'inverse-vs-linear-pnl', 'funding-rate-cost'], title: 'Crypto Futures Profit Formula With a Worked Example', answer: 'Futures profit = quantity × (exit price − entry price) − entry and exit fees, where quantity = margin × leverage ÷ entry price; reverse the prices for a short. For example, $1,000 at 10× from $50,000 to $55,000 with a 0.075% fee per side nets $984.25.' },
  'leverage-roi-calculator': { modified: '2026-12-25', desc: 'How leverage changes ROI on margin, with the formula and a worked 10% move at 2×, 10× and 50×. Includes trading fees, a flat price and liquidation distance.', more: ['liquidation-price-basics', 'position-sizing-risk', 'break-even-price'], title: 'Leverage ROI Calculator Guide: Formula and 10× Example', answer: 'ROI on margin ≈ leverage × price move − leverage × round-trip fee rate. For example, a 10% price rise at 10× with a 0.075% fee per side returns 98.43% on margin, not 100%, and a flat price already loses 1.5%.' },
  'long-short-futures-pnl': { modified: '2026-12-25', desc: 'Calculate PnL on a long or short futures trade: both formulas, a side-by-side profit table at five exit prices, trading fees and the break-even price.', more: ['break-even-price', 'funding-rate-cost', 'inverse-vs-linear-pnl'], title: 'Long vs Short Futures PnL: Formulas and Examples', answer: 'Long PnL = quantity × (exit − entry); short PnL = quantity × (entry − exit); both pay fees on entry and exit. For example, on $10,000 of notional a fall from $50,000 to $46,000 costs a long $814.40 and pays a short $785.60 at 0.075% per side.' },
  'trading-fee-impact': { title: 'Futures Trading Fees: How Much They Cut Your Profit', answer: 'Fees are charged on the leveraged position value, once on entry and once on exit. For example, a 0.075% fee on $10,000 of notional costs about $15 per round trip, which is 1.5% of a $1,000 margin at 10×.' },
  'break-even-price': { title: 'Futures Break-Even Price After Fees: Long and Short', answer: 'For a long, break-even exit = entry × (1 + f) ÷ (1 − f); for a short, entry × (1 − f) ÷ (1 + f), where f is the fee per side. For example, a $50,000 entry at 0.075% breaks even at $50,075.04 long or $49,924.96 short.' },
  'funding-rate-cost': { modified: '2026-12-25', desc: 'Funding cost = position size × funding rate × number of payments. See what 0.01% every 8 hours costs per day and week at 10×, and when you get paid instead.', more: ['liquidation-price-basics', 'position-sizing-risk', 'inverse-vs-linear-pnl'], title: 'Perpetual Funding Rate Cost: Formula and Examples', answer: 'Funding payment = position notional × funding rate, paid at each funding time. For example, $10,000 of notional at 0.01% every 8 hours costs $3 a day, or 0.3% a day of a $1,000 margin; longs pay shorts when the rate is positive.' },
  'liquidation-price-basics': { title: 'Liquidation Price Formula for Leveraged Futures', answer: 'Approximate long liquidation price = entry × (1 − 1/leverage + maintenance margin rate); for a short, entry × (1 + 1/leverage − maintenance margin rate). For example, a 10× long from $50,000 with 0.5% maintenance margin liquidates near $45,250.' },
  'position-sizing-risk': { title: 'Position Size Formula: Risk per Trade and Stop Loss', answer: 'Position size = amount you accept losing ÷ stop distance. For example, risking 1% of a $10,000 account ($100) with a 2% stop gives a $5,000 position, which is 5× leverage on $1,000 of margin.' },
  'inverse-vs-linear-pnl': { title: 'Inverse vs Linear Futures: How PnL Is Calculated', answer: 'Linear PnL = quantity × (exit − entry), settled in a stablecoin; inverse long PnL = contract value × (1/entry − 1/exit), settled in the coin. For example, a $100 inverse contract from $50,000 to $55,000 earns about 0.0001818 BTC, worth $10 at the exit price.' },
};
// Generated text that is wrong in the generator output. The generator lives in another repository, so it is corrected here.
const FIXES = {
  'break-even-price': [[', and it moves closer to the entry as leverage rises.', '. Leverage does not move that price; it only changes how much of your margin the same move costs.']],
};
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const text = h => h.replace(/<[^>]+>/g, '').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const must = (h, re, val, what) => { if (!re.test(h)) throw new Error('pattern missing: ' + what); return h.replace(re, () => val); };
const social = (title, desc) => `<meta property="og:image" content="${SITE}/og-image.png"/><meta property="og:image:width" content="1200"/><meta property="og:image:height" content="630"/><meta name="twitter:card" content="summary_large_image"/><meta name="twitter:title" content="${esc(title)}"/><meta name="twitter:description" content="${desc}"/><meta name="twitter:image" content="${SITE}/og-image.png"/><link rel="icon" href="/favicon.svg"/>`;
const css = '<style id="g-extra">nav:first-child{display:flex;flex-wrap:wrap;gap:.25rem 1.1rem;max-width:46rem;margin:0 auto;padding:1rem 1.25rem 0}nav:first-child a,footer a{color:#5eead4;display:inline-block;padding:.5rem 0;margin-right:.75rem}footer{max-width:46rem;margin:0 auto;padding:0 1.25rem 2rem;font-family:system-ui,sans-serif}body{background:#000;margin:0}.g-wrap code{overflow-wrap:anywhere}.g-wrap .answer{border-left:4px solid #5eead4;background:#0b1220;padding:.8rem 1rem;margin:0 0 1.4rem;color:#f3f4f6}.g-wrap .answer p{margin:0}.g-wrap .picks{margin-top:2.5rem;border-top:1px solid #1f2937;padding-top:1.2rem}.g-wrap .picks .note{color:#9ca3af;font-size:.88rem}</style>';
const amazon = (asin, name, by, place) => `<li><a href="https://www.amazon.com/dp/${asin}?tag=gamebeatonlin-20" rel="sponsored nofollow noopener" target="_blank" data-affiliate-link data-placement="${place}">${name} on Amazon</a> — ${by}</li>`;
const picks = `<section class="picks" aria-label="Books and tools on Amazon"><h2>Books and tools for checking your own numbers</h2><p class="note">As an Amazon Associate I earn from qualifying purchases. These links open Amazon and never change a calculator result.</p><ul>${amazon('0063497476', 'The Intelligent Investor, Third Edition', 'Benjamin Graham and Jason Zweig, on margin of safety', 'profitcalc_guide_intelligent_investor')}${amazon('1119404509', 'The Little Book of Common Sense Investing', 'John C. Bogle, on how costs reduce returns', 'profitcalc_guide_common_sense')}${amazon('B0001EMLZW', 'Financial calculator', 'for working the formulas by hand', 'profitcalc_guide_financial_calculator')}</ul></section>`;

const names = fs.readdirSync(path.join(dist, 'guides'), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name);
for (const n of names) if (!GUIDES[n]) throw new Error('add an answer for guide ' + n);
for (const [slug, g] of Object.entries(GUIDES)) {
  const file = path.join(dist, 'guides', slug, 'index.html');
  let h = fs.readFileSync(file, 'utf8');
  if (h.includes('id="g-extra"')) continue;
  for (const [a, b] of FIXES[slug] || []) { if (!h.includes(a)) throw new Error('correction no longer applies: ' + slug); h = h.replace(a, b); }
  const at = h.indexOf('<h2>FAQ</h2>');
  const faq = at < 0 ? [] : [...h.slice(at, h.indexOf('<nav class="related"')).matchAll(/<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)].map(m => [text(m[1]), text(m[2])]);
  if (!faq.length) throw new Error('no FAQ in ' + slug);
  let desc = h.match(/<meta name="description" content="([^"]*)"/)[1];
  if (g.desc) { h = h.replaceAll(desc, () => g.desc); desc = g.desc; }
  if (g.more) h = must(h, /(?<=<nav class="related"[\s\S]*?)<\/ul>/, g.more.map(s => `<li><a href="/guides/${s}/">${esc(GUIDES[s].title)}</a></li>`).join('') + '</ul>', 'related list');
  h = must(h, /<title>[\s\S]*?<\/title>/, `<title>${esc(g.title)}</title>`, 'title');
  h = must(h, /<meta property="og:title" content="[^"]*"\/>/, `<meta property="og:title" content="${esc(g.title)}"/>`, 'og:title');
  h = h.replaceAll('"dateModified": "2026-12-09"', `"dateModified": "${g.modified || MODIFIED}"`).replace('"@type": "Article", ', `"@type": "Article", "image": "${SITE}/og-image.png", `);
  h = must(h, /<\/h1>/, `</h1>\n<div class="answer"><p><strong>Short answer:</strong> ${esc(g.answer)}</p></div>`, 'h1');
  h = must(h, /<nav class="related"/, picks + '\n<nav class="related"', 'related');
  h = h.replace(/href="\/guides\/([a-z-]+)"/g, 'href="/guides/$1/"');
  h = h.replace('</head>', () => social(g.title, desc) + ld({ '@context': 'https://schema.org', '@type': 'FAQPage', '@id': `${SITE}/guides/${slug}/#faq`, mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }) + css + CLICK + '</head>');
  fs.writeFileSync(file, h);
}
{
  const file = path.join(dist, 'guides', 'index.html');
  let h = fs.readFileSync(file, 'utf8');
  if (!h.includes('id="g-extra"')) {
    const title = text(h.match(/<title>([\s\S]*?)<\/title>/)[1]), desc = h.match(/<meta name="description" content="([^"]*)"/)[1];
    h = h.replace(/href="\/guides\/([a-z-]+)"/g, 'href="/guides/$1/"');
    const list = Object.keys(GUIDES).map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: GUIDES[s].title, url: `${SITE}/guides/${s}/` }));
    h = h.replace('</head>', () => `<meta property="og:type" content="website"/><meta property="og:site_name" content="ProfitCalc"/><meta property="og:title" content="${esc(title)}"/><meta property="og:description" content="${desc}"/><meta property="og:url" content="${SITE}/guides/"/>` + social(title, desc) + ld({ '@context': 'https://schema.org', '@graph': [
      { '@type': 'CollectionPage', '@id': `${SITE}/guides/#page`, url: `${SITE}/guides/`, name: title, description: text(desc), inLanguage: 'en', dateModified: MODIFIED, mainEntity: { '@type': 'ItemList', itemListElement: list } },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'ProfitCalc', item: `${SITE}/` }, { '@type': 'ListItem', position: 2, name: 'Guides', item: `${SITE}/guides/` }] }] }) + css + '</head>');
    fs.writeFileSync(file, h);
  }
}

const walk = (d, b = '') => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name), b + e.name + '/') : [b + e.name]);
const files = new Set(walk(dist));
const urlOf = f => f === 'index.html' ? '/' : f.endsWith('/index.html') ? '/' + f.slice(0, -10) : '/' + f.replace(/\.html$/, '');
const pages = [...files].filter(f => f.endsWith('.html') && !/^(404|discover|google)/.test(f)).sort();
for (const f of pages) {
  const p = path.join(dist, f); let h = fs.readFileSync(p, 'utf8');
  if (!h.includes('googletagmanager.com/gtag/js')) fs.writeFileSync(p, h.replace('</head>', () => GA + '</head>'));
}
const rank = u => u === '/' ? 0 : u === '/guides/' ? 1 : u.startsWith('/guides/') ? 2 : 3;
const urls = pages.map(urlOf).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
const lastmod = u => u === '/' ? HOME_MODIFIED : GUIDES[u.split('/')[2]]?.modified || MODIFIED;
fs.writeFileSync(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${SITE}${u}</loc><lastmod>${lastmod(u)}</lastmod></url>`).join('\n')}\n</urlset>\n`);

// Checks: every internal link must answer 200 without a redirect; canonical = own URL; one title/description per page; JSON-LD parses.
const bad = [], ok = new Set([...urls, ...[...files].filter(f => !f.endsWith('.html')).map(f => '/' + f)]), seen = {};
for (const f of pages) {
  const h = fs.readFileSync(path.join(dist, f), 'utf8'), u = urlOf(f);
  const canon = h.match(/<link rel="canonical" href="([^"]+)"/)?.[1]; if (canon !== SITE + u) bad.push(`${f}: canonical ${canon}`);
  if (h.match(/<meta property="og:url" content="([^"]+)"/)?.[1] !== SITE + u) bad.push(`${f}: og:url`);
  for (const [k, re] of [['title', /<title>([\s\S]*?)<\/title>/], ['description', /<meta\s+name="description"\s+content="([^"]*)"/]]) { const v = h.match(re)?.[1]; if (!v) bad.push(`${f}: no ${k}`); else if (seen[k + v]) bad.push(`${f}: same ${k} as ${seen[k + v]}`); else seen[k + v] = f; }
  for (const t of ['og:image', 'twitter:card', 'gtag/js']) if (!h.includes(t)) bad.push(`${f}: no ${t}`);
  if (/<meta[^>]+noindex/i.test(h)) bad.push(`${f}: noindex`);
  for (const m of h.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) try { JSON.parse(m[1]); } catch (e) { bad.push(`${f}: JSON-LD ${e.message}`); }
  for (const m of h.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) if (!ok.has(m[1])) bad.push(`${f}: link ${m[1]}`);
}
for (const f of ['404.html', 'og-image.png', 'llms.txt', 'ads.txt', '_headers', 'favicon.svg', '9fef1caf8503ff2d0de8f8a8fa4c8904.txt', 'google25c8fbaf264fe6e9.html']) if (!files.has(f)) bad.push('missing file ' + f);
for (const m of fs.readFileSync(path.join(dist, 'llms.txt'), 'utf8').matchAll(/\]\(https:\/\/profitcalc\.tech([^)]*)\)/g)) if (!ok.has(m[1])) bad.push('llms.txt: ' + m[1]);
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log(`finished ${names.length} guides; ${pages.length} indexable pages checked, 0 problems`);
