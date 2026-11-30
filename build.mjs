// 金沢大学 核医学 サイト生成スクリプト
//   node build.mjs          … content/ などから _site/ を作る
// 外部ライブラリのインストールは不要です（Node.js だけで動きます）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from './tools/vendor/marked.esm.js';
import * as T from './tools/templates.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, '_site');
const PREVIEW = process.env.SITE_PREVIEW === '1';      // GitHub Pages 仮公開時は検索エンジンに載せない

export function build() {
  const t0 = Date.now();
  const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));
  const staff = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/staff.json'), 'utf8'));
  config.preview = PREVIEW;
  config.assetVersion = Date.now().toString(36);

  // ---------- content/ を読む
  const pages = [];
  const contentDir = path.join(ROOT, 'content');
  for (const section of fs.readdirSync(contentDir)) {
    const dir = path.join(contentDir, section);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const file of fs.readdirSync(dir)) {
      const ext = path.extname(file).toLowerCase();
      if (!['.html', '.md'].includes(ext) || file.startsWith('_')) continue;
      const { meta, body } = frontMatter(fs.readFileSync(path.join(dir, file), 'utf8'), `${section}/${file}`);
      if (meta.draft === 'true') continue;
      const slug = path.basename(file, ext);
      // ニュースは ファイル名の先頭 YYYY-MM-DD を日付として使える
      const m = slug.match(/^(\d{4}-\d{2}-\d{2})/);
      if (section === 'news' && !meta.date && m) meta.date = m[1];
      const html = ext === '.md' ? marked.parse(body) : body;
      pages.push({
        section, slug, meta, html,
        title: meta.title || slug,
        url: slug === 'index' ? `/${section}/` : `/${section}/${slug}/`,
        hidden: meta.hidden === 'true',
        order: meta.order ? Number(meta.order) : 9999,
        group: meta.group || '',
        source: `content/${section}/${file}`,
      });
    }
  }
  const dup = pages.map(p => p.url).filter((u, i, a) => a.indexOf(u) !== i);
  if (dup.length) throw new Error('同じURLになるファイルがあります: ' + dup.join(', '));

  const news = pages.filter(p => p.section === 'news')
    .sort((a, b) => (b.meta.date || '').localeCompare(a.meta.date || '') || b.slug.localeCompare(a.slug));
  const sections = {};
  for (const p of pages) (sections[p.section] ??= { index: null, children: [] })[p.slug === 'index' ? 'index' : 'children'] = p.slug === 'index' ? p : [...sections[p.section].children, p];
  for (const [name, s] of Object.entries(sections)) {
    const how = config.sections[name]?.order;
    s.children.sort((a, b) => how === 'slug-desc'
      ? b.slug.localeCompare(a.slug, 'en', { numeric: true })
      : a.order - b.order || a.slug.localeCompare(b.slug, 'en', { numeric: true }));
  }
  const ctx = { config, staff, pages, news, sections };

  // ---------- 出力
  const written = new Set();
  const emit = (url, html) => {
    const rel = url.endsWith('/') ? url + 'index.html' : url;
    const depth = url.split('/').length - 2;
    writeIfChanged(path.join(OUT, rel), relativize(html, depth));
    written.add(path.normalize(path.join(OUT, rel)));
  };

  emit('/', T.home(ctx));
  emit('/staff/', T.staffPage(ctx));
  for (const [name, s] of Object.entries(sections)) {
    if (name === 'news') continue;
    emit(`/${name}/`, T.sectionIndex(ctx, name, s));
    for (const p of s.children) emit(p.url, T.page(ctx, p, s));
  }
  emit('/news/', T.newsIndex(ctx));
  news.forEach((p, i) => emit(p.url, T.newsPage(ctx, p, news[i - 1], news[i + 1])));
  // 404 は階層が不定なので絶対パスのまま（本番）／相対（仮公開は1階層想定）
  writeIfChanged(path.join(OUT, '404.html'), PREVIEW ? relativize(T.notFound(ctx), 0) : T.notFound(ctx));
  written.add(path.normalize(path.join(OUT, '404.html')));

  const stamp = d => (d || new Date().toISOString()).slice(0, 10);
  const all = ['/', '/staff/', '/news/', ...Object.keys(sections).filter(n => n !== 'news').map(n => `/${n}/`),
    ...pages.filter(p => p.slug !== 'index' && !p.hidden).map(p => p.url)];
  writeIfChanged(path.join(OUT, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    [...new Set(all)].map(u => `<url><loc>${config.url}${encodeURI(u)}</loc></url>`).join('\n') + '\n</urlset>\n');
  writeIfChanged(path.join(OUT, 'rss.xml'), T.rss(ctx, stamp));
  writeIfChanged(path.join(OUT, 'robots.txt'),
    PREVIEW ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nSitemap: ${config.url}/sitemap.xml\n`);
  writeIfChanged(path.join(OUT, '.htaccess'), htaccess());
  writeIfChanged(path.join(OUT, '.nojekyll'), '');

  // 前回は作ったが今回は作らなかったページ（削除・改名した原稿）を _site から消す
  const manifest = path.join(OUT, '.build-manifest.json');
  const now = [...written].map(f => path.relative(OUT, f).replace(/\\/g, '/'));
  if (fs.existsSync(manifest)) {
    for (const old of JSON.parse(fs.readFileSync(manifest, 'utf8'))) {
      if (now.includes(old)) continue;
      const f = path.join(OUT, old);
      if (fs.existsSync(f)) fs.rmSync(f);
      const d = path.dirname(f);
      if (fs.existsSync(d) && !fs.readdirSync(d).length) fs.rmdirSync(d);
    }
  }
  fs.writeFileSync(manifest, JSON.stringify(now));

  const n1 = copyDir(path.join(ROOT, 'assets'), path.join(OUT, 'assets'));
  const n2 = copyDir(path.join(ROOT, 'static'), OUT);
  const broken = checkLinks(ctx);
  console.log(`[build] ${written.size} ページ、ファイルコピー ${n1 + n2} 件（${((Date.now() - t0) / 1000).toFixed(1)} 秒）` +
    (broken ? ` ／ リンク切れ ${broken} 件` : ''));
  return ctx;
}

// ---------- 小道具
function frontMatter(text, name) {
  text = text.replace(/^﻿/, '');
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const i = line.indexOf(':');
    if (i < 0) { console.warn(`[注意] ${name}: 先頭部分の「${line}」は「項目: 値」の形になっていません`); continue; }
    meta[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["'](.*)["']$/, '$1');
  }
  return { meta, body: text.slice(m[0].length) };
}

// 「/」で始まるサイト内リンクを相対パスに変換（GitHub Pages のサブフォルダでも本番でも動くように）
function relativize(html, depth) {
  const prefix = depth <= 0 ? './' : '../'.repeat(depth);
  return html
    .replace(/\b(href|src|poster|data-src|data-bg)=(["'])\/(?!\/)/g, (_, a, q) => `${a}=${q}${prefix}`)
    .replace(/url\((['"]?)\/(?!\/)/g, (_, q) => `url(${q}${prefix}`);
}

function writeIfChanged(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === data) return;
  fs.writeFileSync(file, data);
}

function copyDir(src, dst) {
  let n = 0;
  if (!fs.existsSync(src)) return 0;
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) { n += copyDir(s, d); continue; }
    const st = fs.statSync(s);
    if (fs.existsSync(d)) { const dt = fs.statSync(d); if (dt.size === st.size && dt.mtimeMs >= st.mtimeMs) continue; }
    fs.mkdirSync(dst, { recursive: true });
    fs.copyFileSync(s, d); n++;
  }
  return n;
}

// サイト内リンク（/ 始まり）の行き先が存在するかを確認して警告する
function checkLinks({ pages }) {
  let broken = 0;
  const seen = new Map();
  for (const p of pages) {
    for (const m of p.html.matchAll(/\b(?:href|src)=["'](\/[^"'#?]*)/g)) {
      let u; try { u = decodeURIComponent(m[1]); } catch { u = m[1]; }
      if (!seen.has(u)) {
        const f = path.join(OUT, u);
        seen.set(u, fs.existsSync(f) && (fs.statSync(f).isFile() || fs.existsSync(path.join(f, 'index.html'))));
      }
      if (!seen.get(u)) { broken++; console.warn(`[リンク切れ] ${p.source} → ${u}`); }
    }
  }
  return broken;
}

// 旧サイト（PHP）のURLを新URLへ転送する設定。Apache 用。GitHub Pages では無視されます。
function htaccess() {
  const f = path.join(ROOT, 'tools/migrate/redirects.json');
  const map = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
  const lines = ['# このファイルは build.mjs が自動生成します（直接編集しない）', 'ErrorDocument 404 /404.html', '',
    '<IfModule mod_rewrite.c>', 'RewriteEngine On', 'RewriteBase /', ''];
  for (const [from, to] of Object.entries(map)) {
    const [p, q] = from.split('?');
    const file = p.replace(/^\//, '').replace(/[.]/g, '\\.');
    if (q) {
      const [k, v] = q.split('=');
      const key = k === 'd_no' || k === 'news_id' ? '(d_no|news_id)' : k;
      lines.push(`RewriteCond %{QUERY_STRING} (^|&)${key}=${v}(&|$)`, `RewriteRule detail\\.php$ ${encodeURI(to)}? [R=301,L]`);
    } else lines.push(`RewriteRule ^${file}$ ${encodeURI(to)} [R=301,L]`);
  }
  lines.push('', '# 旧サイトのその他の .php は各コーナーのトップへ',
    'RewriteCond %{REQUEST_URI} !^/symposium/',
    'RewriteRule ^(news|gairai|works|staff|papers|lectures|link|conference|kenkyukai|diet|kouji)/[^/]*\\.php$ /$1/? [R=301,L]',
    'RewriteCond %{QUERY_STRING} (^|&)data_name=([a-z]+)',
    'RewriteRule ^detail\\.php$ /%2/? [R=301,L]',
    'RewriteRule ^(index|index_test|detail)\\.php$ /? [R=301,L]', '</IfModule>', '');
  return lines.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) build();
