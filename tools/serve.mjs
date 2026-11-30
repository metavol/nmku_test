// 手元で確認するためのプレビュー用サーバー
//   node tools/serve.mjs   →  http://localhost:8080/ を開く
// content/ や assets/ などを保存すると自動で作り直します（ブラウザは再読み込みしてください）。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, '_site');
const PORT = Number(process.env.PORT) || 8080;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.xml': 'application/xml', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.ico': 'image/x-icon', '.pdf': 'application/pdf', '.zip': 'application/zip',
  '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };

// 毎回あたらしいプロセスで build.mjs を実行する（ひな形の変更も確実に反映させるため）
const safeBuild = () => spawnSync(process.execPath, [path.join(ROOT, 'build.mjs')], { stdio: 'inherit' });
safeBuild();

let timer;
for (const dir of ['content', 'assets', 'data', 'tools', 'static']) {
  fs.watch(path.join(ROOT, dir), { recursive: true }, (_, f) => {
    if (f && f.includes('vendor')) return;
    clearTimeout(timer); timer = setTimeout(safeBuild, 250);
  });
}
fs.watch(path.join(ROOT, 'site.config.json'), () => { clearTimeout(timer); timer = setTimeout(safeBuild, 250); });

http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = path.join(OUT, p);
  if (!file.startsWith(OUT)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    if (!p.endsWith('/')) { res.writeHead(301, { Location: p + '/' }).end(); return; }
    file = path.join(file, 'index.html');
  }
  if (!fs.existsSync(file)) {
    res.writeHead(404, { 'Content-Type': TYPES['.html'] });
    res.end(fs.readFileSync(path.join(OUT, '404.html')));
    return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`プレビュー中: http://localhost:${PORT}/   （終了は Ctrl + C）`));
