// 使い方: node build.mjs（依存パッケージなし）
// public/<アプリ>/ を調べ、オフライン用の sw.js と、アプリ一覧（public/index.html）を作り直す
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const PUB = new URL('./public/', import.meta.url).pathname;
const TPL = new URL('./template/', import.meta.url).pathname;
const swTpl = readFileSync(TPL + 'sw.js', 'utf8');
const errors = [], warns = [];
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const walk = (dir, base = '') => readdirSync(join(dir, base)).sort().flatMap(n => {
  const p = base ? base + '/' + n : n;
  if (n.startsWith('.')) return [];
  return statSync(join(dir, p)).isDirectory() ? walk(dir, p) : [p];
});
const makeSw = (dir, prefix, files) => {
  const h = createHash('sha256').update(swTpl);
  for (const f of files) h.update(f).update(readFileSync(join(dir, f)));
  // index.html は「./」として保存（/index.html は Cloudflare が転送するため）
  const list = files.map(f => (f === 'index.html' ? './' : './' + f.split('/').map(encodeURIComponent).join('/')));
  writeFileSync(join(dir, 'sw.js'), swTpl
    .replace('__PREFIX__', () => prefix).replace('__HASH__', () => h.digest('hex').slice(0, 12))
    .replace('__FILES__', () => JSON.stringify(list)));
};

const apps = [];
for (const id of readdirSync(PUB).sort()) {
  const dir = join(PUB, id), page = join(dir, 'index.html');
  if (!statSync(dir).isDirectory() || !existsSync(page)) continue;
  if (!/^[a-z0-9-]+$/.test(id)) { errors.push(`${id}: フォルダ名は半角の小文字・数字・ハイフンだけにする`); continue; }
  const mf = ['manifest.json', 'manifest.webmanifest'].find(f => existsSync(join(dir, f)));
  if (!mf) { errors.push(`${id}: manifest.json がない`); continue; }
  const m = JSON.parse(readFileSync(join(dir, mf), 'utf8'));
  if (/index\.html/.test(m.start_url || '')) errors.push(`${id}: ${mf} の start_url は "./" にする`);
  for (const s of ['192x192', '512x512']) {
    const i = (m.icons || []).find(x => x.sizes === s);
    if (!i || !existsSync(join(dir, i.src))) errors.push(`${id}: ${s} のアイコンがない`);
  }
  let html = readFileSync(page, 'utf8'); const before = html;
  const icon = (m.icons || []).find(x => x.sizes === '192x192')?.src;
  const head = [];
  if (!/rel="manifest"/.test(html)) head.push('<link rel="manifest" href="' + mf + '">');
  if (!/apple-touch-icon/.test(html)) head.push(`<link rel="apple-touch-icon" href="${icon}">`);
  if (!/apple-mobile-web-app-capable/.test(html)) head.push('<meta name="apple-mobile-web-app-capable" content="yes">', '<meta name="mobile-web-app-capable" content="yes">');
  if (!/apple-mobile-web-app-title/.test(html)) head.push(`<meta name="apple-mobile-web-app-title" content="${esc(m.short_name || m.name)}">`);
  if (head.length) html = html.replace(/<\/title>/i, t => t + '\n' + head.join('\n'));
  if (!/serviceWorker/.test(html)) {
    const i = html.lastIndexOf('</body>'), tag = "<script>if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(function(){});</script>\n";
    html = i < 0 ? html + tag : html.slice(0, i) + tag + html.slice(i);
  }
  if (html !== before) writeFileSync(page, html);
  for (const x of html.matchAll(/<(?:script|link|img)[^>]+(?:src|href)="(https?:\/\/[^"]+)"/g))
    if (!/fonts\.(googleapis|gstatic)\.com/.test(x[1])) warns.push(`${id}: 外部ファイルを読み込んでいるためオフラインで動かない恐れ → ${x[1]}`);
  makeSw(dir, `app-${id}@`, walk(dir).filter(f => f !== 'sw.js'));
  apps.push({ id, name: m.name, icon });
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

const rows = apps.map(a => `<li><a href="/${a.id}/" data-app="${a.id}"><img src="/${a.id}/${a.icon}" alt="" width="56" height="56"><span class="n">${esc(a.name)}</span><span class="s"></span></a></li>`).join('\n');
writeFileSync(PUB + 'index.html', readFileSync(TPL + 'index.html', 'utf8').replace('__ROWS__', () => rows));
makeSw(PUB, 'home@', ['index.html', 'manifest.json', 'icon-192.png', 'icon-512.png', ...apps.map(a => `${a.id}/${a.icon}`)]);
warns.forEach(w => console.warn('注意 ' + w));
console.log(`完了: ${apps.map(a => a.id).join(', ')}`);
