// 新着情報のひな形ファイルを作る
//   node tools/new-news.mjs "記事のタイトル"
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let title = process.argv.slice(2).join(' ').trim();
if (!title) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  title = (await rl.question('記事のタイトル: ')).trim();
  rl.close();
}
if (!title) { console.error('タイトルが空です。'); process.exit(1); }

const now = new Date(Date.now() + 9 * 3600 * 1000).toISOString();          // 日本時間
const date = now.slice(0, 10), hm = now.slice(11, 16).replace(':', '');
const file = path.join(ROOT, 'content', 'news', `${date}-${hm}.md`);
fs.writeFileSync(file, `---
title: ${title}
date: ${date}
image:
---

ここに本文を書きます。空行で段落が分かれます。

<!-- 写真を入れるとき： static/uploads/images/news/ に写真を置いて、下のように書きます。
     上の image: にも同じパスを書くと、トップページに写真つきで表示されます。
![写真の説明](/uploads/images/news/ファイル名.jpg)
-->
`);
console.log('作成しました: ' + path.relative(ROOT, file));
