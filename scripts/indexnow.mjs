// IndexNow 提交脚本：把 sitemap 里的网址推送给 Bing 等支持 IndexNow 的搜索引擎。
//
//   node scripts/indexnow.mjs            只打印将要提交的内容（默认，不发请求）
//   node scripts/indexnow.mjs --submit   真正提交
//   node scripts/indexnow.mjs --submit --since 2026-12-09   只提交 lastmod 不早于该日期的网址
//
// 前提：网站已经部署上线，且 https://jichangjiasu.blog/<密钥>.txt 可以访问。
// 密钥文件在 public/ 下（32 位十六进制文件名），构建时会原样复制到站点根目录。
import fs from 'node:fs';
import path from 'node:path';

const HOST = 'jichangjiasu.blog';
const ROOT = process.cwd();
const args = process.argv.slice(2);
const submit = args.includes('--submit');
const since = args.includes('--since') ? args[args.indexOf('--since') + 1] : null;

const keyFile = fs.readdirSync(path.join(ROOT, 'public')).find((f) => /^[a-f0-9]{32}\.txt$/.test(f));
if (!keyFile) {
  console.error('public/ 下没有找到 IndexNow 密钥文件（32 位十六进制 .txt）');
  process.exit(1);
}
const key = keyFile.replace('.txt', '');

const sitemapPath = path.join(ROOT, 'dist', 'sitemap.xml');
if (!fs.existsSync(sitemapPath)) {
  console.error('没有找到 dist/sitemap.xml，请先运行 npm run build');
  process.exit(1);
}
const urls = [...fs.readFileSync(sitemapPath, 'utf8').matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod><\/url>/g)]
  .filter((m) => !since || m[2] >= since)
  .map((m) => m[1]);

const payload = {
  host: HOST,
  key,
  keyLocation: `https://${HOST}/${keyFile}`,
  urlList: urls,
};

console.log(`IndexNow：${urls.length} 个网址${since ? `（lastmod ≥ ${since}）` : ''}`);
console.log(`密钥文件：${payload.keyLocation}`);

if (!submit) {
  console.log(urls.slice(0, 10).join('\n'));
  if (urls.length > 10) console.log(`… 以及另外 ${urls.length - 10} 个`);
  console.log('\n以上为预览，没有发送任何请求。确认网站已上线后，加上 --submit 提交。');
  process.exit(0);
}
if (!urls.length) {
  console.log('没有需要提交的网址。');
  process.exit(0);
}

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(payload),
});
// 200 / 202 表示已接收；403 多半是密钥文件还访问不到；422 是网址与 host 不匹配
console.log(`IndexNow 返回：${res.status} ${res.statusText}`);
process.exit(res.ok ? 0 : 1);
