// Writes the prices, official lines and links of js/config.js into index.html (and the structured data
// from the visible FAQ), so the page stays correct without JavaScript. Usage: node qa/tools/apply-config.js [--check]
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
(async () => {
  const root = path.join(__dirname, '..', '..'), tmp = path.join(require('os').tmpdir(), 'config-' + process.pid + '.mjs');
  fs.copyFileSync(path.join(root, 'js/config.js'), tmp);
  const { LINKS, TEXT } = await import(pathToFileURL(tmp)); fs.unlinkSync(tmp);
  const file = path.join(root, 'index.html'), old = fs.readFileSync(file, 'utf8');
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  let html = old.replace(/(<(\w+)\b[^>]*\bdata-text="(\w+)"[^>]*>)([^<]*)(<\/\2>)/g, (m, open, tag, k, was, close) => k in TEXT ? open + esc(TEXT[k]) + close : m);
  html = html.replace(/<a\b[^>]*\bdata-link="(\w+)"[^>]*>/g, (m, k) => k in LINKS ? m.replace(/href="[^"]*"/, 'href="' + LINKS[k].replace(/&/g, '&amp;') + '"') : m);
  // structured data: same words as the visible questions and answers
  const plain = t => t.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const faq = [...html.matchAll(/<details[^>]*><summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)].filter(m => m[2].includes('class="ans"')).map(m => ({ '@type': 'Question', name: plain(m[1]), acceptedAnswer: { '@type': 'Answer', text: plain(m[2]) } }));
  const site = 'https://romanempiretools.netlify.app/';
  const ld = { '@context': 'https://schema.org', '@graph': [{ '@type': 'Organization', name: 'Roman Empire', url: site, logo: site + 'assets/icon-192.png', sameAs: [LINKS.instagram, LINKS.tiktok] }, { '@type': 'FAQPage', mainEntity: faq }] };
  html = html.replace(/(<script type="application\/ld\+json">)[\s\S]*?(<\/script>)/, (m, a, b) => a + JSON.stringify(ld).replace(/</g, '\\u003c') + b);
  if (process.argv.includes('--check')) { console.log(html === old ? 'index.html matches js/config.js' : 'index.html differs from js/config.js'); process.exit(html === old ? 0 : 1); }
  if (html !== old) fs.writeFileSync(file, html);
  console.log(html === old ? 'nothing to change' : 'index.html updated');
})();
