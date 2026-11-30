// ページのひな形（HTML）。見た目の構造を変えたいときはここを編集します。
// リンクはすべて「/」始まりで書きます（build.mjs が各ページ用の相対パスに直します）。

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmtDate = d => (d || '').replace(/-/g, '.');
const strip = h => h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const excerpt = (h, n = 110) => { const t = strip(h); return t.length > n ? t.slice(0, n) + '…' : t; };
const nuc = n => n ? `<span class="nuc" aria-hidden="true"><sup>${esc(n[0])}</sup>${esc(n[1])}</span>` : '';
const ext = u => /^https?:/.test(u) ? ' target="_blank" rel="noopener"' : '';
const lazy = html => html.replace(/<img (?![^>]*loading=)/g, '<img loading="lazy" decoding="async" ');
const mailto = e => { // メールアドレスを機械的な収集から守るため文字参照にする
  const enc = [...e].map(c => `&#${c.charCodeAt(0)};`).join('');
  return `<a href="mailto:${enc}">${enc}</a>`;
};

const MARK = `<svg class="brand-mark" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M6 31 C14 31 16 9 34 9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="26.5" cy="14" r="4.2" class="brand-dot"/></svg>`;
// 減衰曲線（半減期）をモチーフにした飾り線
const DECAY = `<svg class="decay" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 4 C 220 4 300 112 1200 116" fill="none" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>`;

function layout(ctx, { title, desc, url, cls = '', main, image }) {
  const c = ctx.config;
  const full = title ? `${title}｜${c.name}` : `${c.name}｜${c.nameEn}`;
  const v = c.assetVersion;
  const cur = c.nav.find(n => n.url === url || (n.children || []).some(k => k.url.split('#')[0] === url)) ||
    c.nav.find(n => url !== '/' && (n.children || []).some(k => url.startsWith(k.url.split('#')[0]) && k.url.split('#')[0] !== '/'));
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(desc || c.description)}">
${c.preview ? '<meta name="robots" content="noindex,nofollow">' : `<link rel="canonical" href="${c.url}${encodeURI(url)}">`}
<meta property="og:type" content="${url === '/' ? 'website' : 'article'}">
<meta property="og:title" content="${esc(full)}">
<meta property="og:description" content="${esc(desc || c.description)}">
<meta property="og:site_name" content="${esc(c.name)}">
<meta property="og:image" content="${c.url}${image || c.hero.slides[0].image}">
<meta name="format-detection" content="telephone=no">
<link rel="icon" href="/favicon.ico">
<link rel="alternate" type="application/rss+xml" title="${esc(c.name)} 新着情報" href="/rss.xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Zen+Kaku+Gothic+New:wght@400;500;700&family=Zen+Old+Mincho:wght@500;700&family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;1,9..144,400&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/css/site.css?v=${v}">
</head>
<body class="${cls}">
<a class="skip" href="#main">本文へ移動</a>
<header class="site-header" id="top">
  <a class="brand" href="/" aria-label="${esc(c.name)} ホーム">${MARK}<span class="brand-text"><span class="brand-ja">${esc(c.name)}</span><span class="brand-en">Nuclear Medicine, Kanazawa University</span></span></a>
  <button class="menu-btn" type="button" aria-expanded="false" aria-controls="gnav"><span class="menu-btn-bars"></span><span class="menu-btn-label">メニュー</span></button>
  <nav class="gnav" id="gnav" aria-label="メインメニュー">
    <ul class="gnav-list">
${c.nav.map(n => `      <li class="gnav-item${n.children ? ' has-sub' : ''}${n === cur ? ' is-current' : ''}">
        <a class="gnav-link" href="${n.url}">${esc(n.title)}</a>${n.children ? `
        <button class="gnav-toggle" type="button" aria-expanded="false" aria-label="${esc(n.title)}のメニューを開く"></button>
        <ul class="gnav-sub">${n.children.map(k => `<li><a href="${k.url}">${esc(k.title)}</a></li>`).join('')}</ul>` : ''}
      </li>`).join('\n')}
    </ul>
  </nav>
</header>
<main id="main">
${main}
</main>
<footer class="site-footer">
  ${DECAY}
  <div class="footer-inner">
    <div class="footer-id">
      <p class="footer-name">${MARK}<span>${esc(c.name)}</span></p>
      <p class="footer-full">${esc(c.nameFull).replace(' ／ ', '<br>')}</p>
      <address>${esc(c.contact.postcode)} ${esc(c.contact.address)}<br>
      TEL <a href="tel:${c.contact.tel.replace(/-/g, '')}">${esc(c.contact.tel)}</a>　FAX ${esc(c.contact.fax)}<br>
      ${mailto(c.contact.email)}</address>
      <p class="footer-sns">${c.sns.map(s => `<a href="${s.url}" target="_blank" rel="noopener">${esc(s.label)}</a>`).join('')}</p>
    </div>
    <nav class="footer-nav" aria-label="フッターメニュー">
${c.nav.filter(n => n.children).map(n => `      <div><p><a href="${n.url}">${esc(n.title)}</a></p><ul>${n.children.map(k => `<li><a href="${k.url}">${esc(k.title)}</a></li>`).join('')}</ul></div>`).join('\n')}
    </nav>
  </div>
  <div class="footer-bottom">
    <ul class="footer-links">${c.footerLinks.map(l => `<li><a href="${l.url}" target="_blank" rel="noopener">${esc(l.title)}</a></li>`).join('')}</ul>
    <p class="copyright">© ${esc(c.nameEn)}</p>
  </div>
</footer>
<script src="/assets/js/site.js?v=${v}" defer></script>
</body>
</html>
`;
}

// 下層ページ共通のタイトル帯
function pageHead(ctx, { section, title, crumbs = [], date }) {
  const s = ctx.config.sections[section] || {};
  const trail = [{ title: 'ホーム', url: '/' }, ...crumbs];
  return `<div class="page-head">
  <div class="page-head-inner">
    <p class="page-label">${nuc(s.nuclide)}<span>${esc(s.en || '')}</span></p>
    <h1 class="page-title">${esc(title)}</h1>
    ${date ? `<p class="page-date"><time datetime="${date}">${fmtDate(date)}</time></p>` : ''}
  </div>
  ${DECAY}
</div>
<nav class="crumbs" aria-label="現在位置"><ol>${trail.map(t => `<li><a href="${t.url}">${esc(t.title)}</a></li>`).join('')}<li aria-current="page">${esc(title)}</li></ol></nav>`;
}

function groupBy(list, groups) {
  const out = new Map((groups || []).map(g => [g, []]));
  for (const p of list) (out.get(p.group) || out.set(p.group, []).get(p.group)).push(p);
  return [...out].filter(([, v]) => v.length);
}

function sideNav(ctx, name, s, current) {
  const sec = ctx.config.sections[name] || {};
  const visible = s.children.filter(p => !p.hidden);
  if (!visible.length) return '';
  return `<aside class="side">
  <p class="side-title"><a href="/${name}/">${esc(sec.title || name)}</a></p>
  ${groupBy(visible, sec.groups).map(([g, list]) => `${g ? `<p class="side-group">${esc(g)}</p>` : ''}
  <ul>${list.map(p => `<li><a href="${p.url}"${p === current ? ' aria-current="page"' : ''}>${esc(p.title)}</a></li>`).join('')}</ul>`).join('\n')}
</aside>`;
}

export function sectionIndex(ctx, name, s) {
  const sec = ctx.config.sections[name] || { title: name };
  const visible = s.children.filter(p => !p.hidden);
  const title = s.index?.meta.title && s.index.meta.title !== 'index' ? s.index.title : sec.title;
  const list = visible.length ? groupBy(visible, sec.groups).map(([g, items]) => `
    <section class="index-group"${g ? ` id="${esc(g)}"` : ''}>
      ${g ? `<h2 class="index-group-title">${esc(g)}</h2>` : ''}
      <ul class="index-list">${items.map(p => `<li><a href="${p.url}"><span>${esc(p.title)}</span></a></li>`).join('')}</ul>
    </section>`).join('') : '';
  return layout(ctx, {
    title: sec.title, url: `/${name}/`, cls: 'is-sub',
    desc: s.index ? excerpt(s.index.html) : `${ctx.config.name}の「${sec.title}」のページです。`,
    main: `${pageHead(ctx, { section: name, title })}
<div class="container${visible.length && s.index ? ' with-side' : ''}">
  <article class="content">
    ${s.index ? `<div class="prose">${lazy(s.index.html)}</div>` : ''}
    ${visible.length && !s.index ? list : ''}
  </article>
  ${visible.length && s.index ? sideNav(ctx, name, s, null) : ''}
</div>`,
  });
}

export function page(ctx, p, s) {
  const sec = ctx.config.sections[p.section] || { title: p.section };
  return layout(ctx, {
    title: `${p.title}｜${sec.title}`, url: p.url, cls: 'is-sub', desc: excerpt(p.html) || p.title,
    main: `${pageHead(ctx, { section: p.section, title: p.title, crumbs: [{ title: sec.title, url: `/${p.section}/` }] })}
<div class="container with-side">
  <article class="content">
    <div class="prose">${lazy(p.html)}</div>
    ${p.meta.updated ? `<p class="updated">最終更新 ${fmtDate(p.meta.updated)}</p>` : ''}
  </article>
  ${sideNav(ctx, p.section, s, p)}
</div>`,
  });
}

export function newsIndex(ctx) {
  const years = new Map();
  for (const p of ctx.news) { const y = (p.meta.date || '').slice(0, 4) || '----'; (years.get(y) || years.set(y, []).get(y)).push(p); }
  return layout(ctx, {
    title: '新着情報', url: '/news/', cls: 'is-sub', desc: `${ctx.config.name}からのお知らせ一覧です。`,
    main: `${pageHead(ctx, { section: 'news', title: '新着情報' })}
<div class="container">
  <nav class="year-nav" aria-label="年で絞り込む">${[...years.keys()].map(y => `<a href="#y${y}">${y}</a>`).join('')}</nav>
  ${[...years].map(([y, list]) => `<section class="news-year" id="y${y}">
    <h2 class="news-year-title"><span>${y}</span></h2>
    <ul class="news-list">${list.map(p => `<li><a href="${p.url}"><time datetime="${p.meta.date}">${fmtDate(p.meta.date)}</time><span>${esc(p.title)}</span></a></li>`).join('')}</ul>
  </section>`).join('\n')}
</div>`,
  });
}

export function newsPage(ctx, p, newer, older) {
  return layout(ctx, {
    title: p.title, url: p.url, cls: 'is-sub', desc: excerpt(p.html) || p.title, image: p.meta.image,
    main: `${pageHead(ctx, { section: 'news', title: p.title, date: p.meta.date, crumbs: [{ title: '新着情報', url: '/news/' }] })}
<div class="container narrow">
  <article class="content">
    <div class="prose">${lazy(p.html)}</div>
  </article>
  <nav class="pager" aria-label="前後の記事">
    ${older ? `<a class="pager-prev" href="${older.url}"><small>前の記事</small><span>${esc(older.title)}</span></a>` : '<span></span>'}
    <a class="pager-all" href="/news/">一覧</a>
    ${newer ? `<a class="pager-next" href="${newer.url}"><small>次の記事</small><span>${esc(newer.title)}</span></a>` : '<span></span>'}
  </nav>
</div>`,
  });
}

export function staffPage(ctx) {
  const card = m => `<li class="staff-card">
      <div class="staff-photo">${m.photo ? `<img src="${m.photo}" alt="${esc(m.name)}" loading="lazy" decoding="async">` : `<span aria-hidden="true">${esc(m.name.slice(0, 1))}</span>`}</div>
      <div class="staff-body">
        ${m.role ? `<p class="staff-role">${m.role}</p>` : ''}
        <h3 class="staff-name">${m.url ? `<a href="${m.url}"${ext(m.url)}>${esc(m.name)}</a>` : esc(m.name)}</h3>
        ${m.name_en ? `<p class="staff-en">${esc(m.name_en)}</p>` : ''}
        ${m.specialty ? `<p class="staff-spec"><span>専門分野</span>${esc(m.specialty)}</p>` : ''}
        ${m.note ? `<p class="staff-note">${m.note}</p>` : ''}
        ${m.links ? `<p class="staff-links">${m.links.map(l => `<a href="${l.url}"${ext(l.url)}>${esc(l.label)}</a>`).join('')}</p>` : ''}
      </div>
    </li>`;
  const row = m => `<li><p class="alumni-name">${m.url ? `<a href="${m.url}"${ext(m.url)}>${esc(m.name)}</a>` : esc(m.name)}${m.name_en ? ` <span>${esc(m.name_en)}</span>` : ''}</p><p class="alumni-role">${m.role || ''}</p></li>`;
  return layout(ctx, {
    title: 'スタッフ紹介', url: '/staff/', cls: 'is-sub', desc: `${ctx.config.name}のスタッフ紹介です。`,
    main: `${pageHead(ctx, { section: 'staff', title: 'スタッフ紹介' })}
<div class="container">
${ctx.staff.map((g, i) => `  <section class="staff-group">
    ${i ? `<h2 class="index-group-title">${esc(g.title)}</h2>` : ''}
    ${g.style === 'list' || (i && !g.members.some(m => m.photo)) ? `<ul class="alumni-list">${g.members.map(row).join('')}</ul>` : `<ul class="staff-grid">${g.members.map(card).join('')}</ul>`}
  </section>`).join('\n')}
</div>`,
  });
}

export function home(ctx) {
  const c = ctx.config, h = c.hero;
  const latest = ctx.news.slice(0, c.homeNewsCount || 6);
  const feature = latest.find(p => p.meta.image);     // 写真つきの最新記事を大きく表示
  const about = ctx.sections.about?.index;
  const fields = (ctx.sections.works?.children || []).filter(p => p.group === '専門分野');
  const fieldNuc = { cardiology: ['99m', 'Tc'], oncology: ['18', 'F'], neurology: ['123', 'I'], endocrinology: ['131', 'I'] };
  const fieldEn = { cardiology: 'Cardiology', oncology: 'Oncology', neurology: 'Neurology', endocrinology: 'Endocrinology' };
  return layout(ctx, {
    title: '', url: '/', cls: 'is-home',
    main: `<section class="hero" data-seconds="${h.seconds || 7}">
  <div class="hero-slides">
    ${h.slides.map((s, i) => `<div class="hero-slide${i ? '' : ' is-active'}" role="img" aria-label="${esc(s.alt || '')}" style="background-image:url(${s.image});background-position:${s.position || 'center'}"></div>`).join('\n    ')}
  </div>
  <div class="hero-shade"></div>
  <div class="hero-text">
    <p class="hero-en">${nuc(['18', 'F'])}<span>${esc(h.en)}</span></p>
    <h1 class="hero-copy">${h.copy.map(l => `<span>${esc(l)}</span>`).join('')}</h1>
    <p class="hero-lead">${esc(h.lead)}</p>
  </div>
  <a class="hero-scroll" href="#doors" aria-label="下へ"><span>Scroll</span></a>
</section>

<section class="doors" id="doors" aria-label="目的別のご案内">
  ${c.doors.map((d, i) => `<a class="door" href="${d.url}">
    <span class="door-no">${String(i + 1).padStart(2, '0')}</span>
    <span class="door-en">${esc(d.en)}</span>
    <span class="door-title">${esc(d.title)}</span>
    <span class="door-text">${esc(d.text)}</span>
    <span class="door-arrow" aria-hidden="true"></span>
  </a>`).join('\n  ')}
</section>

<section class="home-about">
  <div class="home-about-inner">
    <div class="home-about-num" aria-hidden="true"><span>since</span>1973</div>
    <div class="home-about-body">
      <p class="sec-label">${nuc(['99m', 'Tc'])}<span>About Us</span></p>
      <h2 class="sec-title">日本で最初の、<br>核医学専門講座。</h2>
      ${about?.meta.lead ? `<p>${about.meta.lead}</p>` : ''}
      <p class="more"><a class="btn" href="/about/">教室について・核医学とは</a><a class="btn btn-ghost" href="/staff/">スタッフ紹介</a></p>
    </div>
  </div>
</section>

<section class="home-news">
  <div class="sec-head">
    <p class="sec-label">${nuc(['18', 'F'])}<span>News</span></p>
    <h2 class="sec-title">新着情報</h2>
    <a class="sec-more" href="/news/">一覧を見る</a>
  </div>
  <div class="news-home">
    ${feature ? `<a class="news-feature" href="${feature.url}">
      <div class="news-feature-img"><img src="${feature.meta.image}" alt="" loading="lazy" decoding="async"></div>
      <time datetime="${feature.meta.date}">${fmtDate(feature.meta.date)}</time>
      <p>${esc(feature.title)}</p>
    </a>` : ''}
    <ul class="news-list">${latest.filter(p => p !== feature).map(p => `<li><a href="${p.url}"><time datetime="${p.meta.date}">${fmtDate(p.meta.date)}</time><span>${esc(p.title)}</span></a></li>`).join('')}</ul>
  </div>
</section>

<section class="home-fields">
  <div class="sec-head">
    <p class="sec-label">${nuc(['131', 'I'])}<span>Specialties</span></p>
    <h2 class="sec-title">専門分野</h2>
  </div>
  <ul class="fields">
    ${fields.map(p => `<li><a class="field" href="${p.url}">${nuc(fieldNuc[p.slug])}<span class="field-title">${esc(p.title)}</span><span class="field-en">${fieldEn[p.slug] || ''}</span></a></li>`).join('\n    ')}
  </ul>
  <ul class="quick">
    <li><a href="/works/radionuclide-therapy/">核医学治療</a></li>
    <li><a href="/diet/">ヨウ素制限の食事療法</a></li>
    <li><a href="/petct/">PET/CT検査の書類</a></li>
    <li><a href="/kouji/">進行中の研究に関する公示</a></li>
    <li><a href="/conference/">核医学カンファレンス</a></li>
    <li><a href="/kenkyukai/">北陸循環器核医学研究会</a></li>
  </ul>
</section>

<section class="home-contact">
  <div class="home-contact-inner">
    <div>
      <p class="sec-label">${nuc(['68', 'Ga'])}<span>Contact</span></p>
      <h2 class="sec-title">お問い合わせ・アクセス</h2>
    </div>
    <div class="home-contact-body">
      <p>${esc(c.contact.place)}<br>${esc(c.contact.postcode)} ${esc(c.contact.address)}</p>
      <p class="home-contact-tel"><a href="tel:${c.contact.tel.replace(/-/g, '')}">${esc(c.contact.tel)}</a></p>
      <p>FAX ${esc(c.contact.fax)}　／　${mailto(c.contact.email)}</p>
      <p class="more"><a class="btn btn-light" href="${c.contact.map}" target="_blank" rel="noopener">地図を見る</a>${c.sns.map(s => `<a class="btn btn-ghost-light" href="${s.url}" target="_blank" rel="noopener">${esc(s.label)}</a>`).join('')}</p>
    </div>
  </div>
</section>`,
  });
}

export function notFound(ctx) {
  return layout(ctx, {
    title: 'ページが見つかりません', url: '/404.html', cls: 'is-sub',
    main: `${pageHead(ctx, { section: '', title: 'ページが見つかりません' })}
<div class="container narrow"><div class="prose">
  <p>お探しのページは移動または削除された可能性があります。サイトのリニューアルに伴い、URLが変更されています。</p>
  <p><a class="btn" href="/">ホームへ戻る</a></p>
</div></div>`,
  });
}

export function rss(ctx, stamp) {
  const c = ctx.config;
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>${esc(c.name)} 新着情報</title><link>${c.url}/</link><description>${esc(c.description)}</description><language>ja</language>
${ctx.news.slice(0, 30).map(p => `<item><title>${esc(p.title)}</title><link>${c.url}${p.url}</link><guid>${c.url}${p.url}</guid><pubDate>${new Date(stamp(p.meta.date) + 'T09:00:00+09:00').toUTCString()}</pubDate><description>${esc(excerpt(p.html, 200))}</description></item>`).join('\n')}
</channel></rss>
`;
}
