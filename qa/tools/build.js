// Makes dist/ and the zip. No bundling: files are copied, and every css, js, vendor and asset file
// gets a version in its name so browsers can keep it for a year. js/config.js keeps its plain name
// (prices and links must refresh at once). Usage: node qa/tools/build.js
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..', '..'), dist = path.join(root, 'dist');
const walk = d => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]);
const FIXED = ['js/config.js', 'assets/social-cover.jpg'];
const text = f => /\.(html|css|js|svg)$/.test(f);
let files = ['css', 'js', 'vendor', 'assets'].flatMap(walk).filter(f => !/rex-clip|\/parts\//.test(f)).sort();
const top = ['index.html', 'robots.txt', 'sitemap.xml', 'favicon.ico', '_headers'].filter(f => fs.existsSync(path.join(root, f)));
const read = f => fs.readFileSync(path.join(root, f));
const h = crypto.createHash('sha256'); files.filter(f => !FIXED.includes(f)).forEach(f => h.update(f).update(read(f)));
const id = h.digest('hex').slice(0, 8);
const named = f => FIXED.includes(f) ? f : f.replace(/(\.min)?\.(\w+)$/, `.${id}$1.$2`);
// rename by base name, longest first; only where the name is used as a path
const names = files.filter(f => named(f) !== f).map(f => [path.basename(f), path.basename(named(f))]).sort((a, b) => b[0].length - a[0].length);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const re = new RegExp(`(["'(/])(${names.map(n => esc(n[0])).join('|')})(?=["')?#])`, 'g'), map = new Map(names);
const relink = s => s.replace(re, (m, a, n) => a + map.get(n));
fs.rmSync(dist, { recursive: true, force: true });
const put = (f, data) => { const p = path.join(dist, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, data); };
[...top, ...files].forEach(f => put(files.includes(f) ? named(f) : f, text(f) ? relink(read(f).toString('utf8')) : read(f)));
// the page's one inline script is allowed by its fingerprint, worked out again at every build
const inline = [...fs.readFileSync(path.join(dist, 'index.html'), 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`).join(' ');
fs.writeFileSync(path.join(dist, '_headers'), fs.readFileSync(path.join(dist, '_headers'), 'utf8').replace('INLINE_HASH', inline));
const used = fs.readFileSync(path.join(dist, 'index.html'), 'utf8') + files.filter(text).map(f => fs.readFileSync(path.join(dist, named(f)), 'utf8')).join('\n');
const orphan = files.filter(f => !used.includes(path.basename(named(f))));
// one exact rule per file, so no two cache rules can overlap
const rule = (p, v) => `/${p}\n  Cache-Control: ${v}\n`;
fs.appendFileSync(path.join(dist, '_headers'), '\n' + files.map(f => rule(named(f), named(f) === f ? (f.endsWith('.js') ? 'public, max-age=0, must-revalidate' : 'public, max-age=86400') : 'public, max-age=31536000, immutable')).join(''));
const zip = path.join(root, 'roman-empire-site-v2.zip'); fs.rmSync(zip, { force: true });
execFileSync('zip', ['-qr', '-X', zip, '.'], { cwd: dist });
console.log('version', id, '| files', top.length + files.length, '| zip', Math.round(fs.statSync(zip).size / 1024) + ' KB', orphan.length ? '| not referenced: ' + orphan.join(', ') : '');
