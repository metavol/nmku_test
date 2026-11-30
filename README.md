# 金沢大学 核医学 ホームページ

PHP・データベースを使わない「静的サイト」です。
`content/` などの原稿から `node build.mjs` で `_site/` フォルダ（公開用のHTML一式）を作り、それをサーバーに置くだけで動きます。

- 必要なもの：**Node.js**（v20以上）だけ。`npm install` は不要です。
- 本番：`_site/` の中身を FTP で `https://nucmed.w3.kanazawa-u.ac.jp/` にアップロード
- 仮公開：GitHub に push すると GitHub Pages に自動公開（`.github/workflows/pages.yml`）

## よくある更新

| やりたいこと | 編集する場所 |
|---|---|
| 新着情報を追加 | `new-news.bat` をダブルクリック → `content/news/` にできたファイルを編集 |
| スタッフの追加・異動 | `data/staff.json` |
| 外来担当表など各ページの修正 | `content/<コーナー名>/<ページ>.html`（または `.md`） |
| メニュー・連絡先・トップの写真やキャッチコピー | `site.config.json` |
| PDF を置く | `static/pdf/` に入れて、本文から `/pdf/ファイル名.pdf` でリンク |
| 写真を置く | `static/uploads/images/…` に入れて、本文から `/uploads/images/…` で表示 |
| 色・書体 | `assets/css/site.css` の先頭 `:root { … }` |
| ページの骨組み（ヘッダー・フッター・トップの構成） | `tools/templates.mjs` |

編集したら **`preview.bat`** をダブルクリックすると、ブラウザで http://localhost:8080/ が開いて確認できます（保存のたびに自動で作り直されます。ブラウザは再読み込みしてください）。

## 新着情報の書き方

`content/news/2026-12-01-1530.md` のようなファイル1つが記事1本です。

```markdown
---
title: 記事のタイトル
date: 2026-12-01
image: /uploads/images/news/2612.jpg
---

本文をここに書きます。空行で段落が分かれます。

![写真の説明](/uploads/images/news/2612.jpg)

[PDFはこちら](/pdf/2612.pdf)
```

- 先頭の `---` で囲んだ部分が「タイトル・日付」などの設定です。
- `image:` を書くと、トップページの新着欄に写真つきで大きく表示されます（省略可）。
- `draft: true` と書いておくと公開されません（下書き）。
- 拡張子 `.md` は Markdown、`.html` は HTML をそのまま書けます。旧サイトから移行した記事は `.html` です。
- 写真は長辺 1600px 程度に縮小してから置いてください（スマホの写真そのままだと重くなります）。

## ページの追加

`content/works/new-page.md` を作ると `/works/new-page/` というページができ、そのコーナーの一覧とサイドメニューに自動で載ります。

```markdown
---
title: ページのタイトル
group: 診療
order: 5
---
```

- `group`：一覧の中の見出し（`site.config.json` の `sections` → `groups` の順に並びます）
- `order`：並び順（小さいほど上）
- `hidden: true`：一覧に載せない（URLを知っている人だけ見られる）

**リンクや画像のパスは、必ず `/` から始めて書きます**（例：`/gairai/`、`/pdf/abc.pdf`）。
ビルド時に各ページからの相対パスへ自動変換されるので、GitHub Pages でも本番でも同じ原稿で動きます。
ビルド時に「リンク切れ」と表示されたら、そのファイル名・リンク先を確認してください。

## スタッフ（data/staff.json）

```json
{
  "photo": "/uploads/images/staff/staff_profile10.jpg",
  "name": "平田 健司",
  "name_en": "Hirata Kenji",
  "url": "https://researchmap.jp/khirata",
  "role": "教授、診療科長",
  "specialty": "核医学診断、核医学治療、人工知能（AI）",
  "links": [{ "label": "研究者情報", "url": "https://…" }]
}
```

`name` 以外は省略できます。並べた順に表示されます。写真は縦長（4:5 くらい）、長辺 700px 程度が目安です。

## トップページの写真（横幅いっぱいの写真）

`assets/img/hero/` に写真を置き、`site.config.json` の `hero.slides` に並べます。2枚以上あると自動で切り替わります。

```json
"slides": [
  { "image": "/assets/img/hero/hero-01.jpg", "position": "50% 62%", "alt": "金沢大学附属病院" },
  { "image": "/assets/img/hero/hero-02.jpg", "position": "center", "alt": "PET/CT装置" }
]
```

- 横長（3:2 か 16:9）、幅 2400px 程度、1枚 500KB〜1MB が目安。
- `position` は写真のどこを中心に見せるか（`左右 上下`）。人物の顔が切れるときに調整します。
- 文字が左下に載るので、**左下が暗め・シンプルな写真**が向いています。

## 公開の手順

### 仮公開（GitHub Pages）

1. GitHub に空のリポジトリを作る
2. このフォルダで `git remote add origin <リポジトリのURL>` → `git push -u origin main`
3. GitHub の Settings → Pages → Source を **GitHub Actions** にする
4. 以後は push するたびに自動で更新されます（仮公開中は検索エンジンに載らない設定です）

### 本番（FTP）

1. `build.bat` をダブルクリック（`_site/` が最新になります）
2. FTPソフト（WinSCP、FileZilla など）で **`_site/` の中身**をサーバーの公開フォルダへアップロード

**初回の切り替え時だけ**、次の作業が必要です。

- サーバー上の旧ファイルをバックアップ
- 旧サイトの `index.php` を削除（残っていると新しい `index.html` より優先されることがあります）
- 旧サイトの `*.php`、`manage/`（旧更新ツール）、`sqlite_db/`、`lib/` を削除（PHPを使わなくなるため。残すと安全上よくありません）
- `symposium/`（TAT-10、1.8GB）と `NMC/` は新サイトに含めていません。サーバー上にそのまま残してください
- `_site/.htaccess` は旧URL（`news/detail.php?news_id=…` など）を新URLへ自動転送するためのものです。アップロード後にサイトが「500エラー」になる場合は、このファイルだけ削除してください（転送は効かなくなりますがサイトは動きます）

## フォルダ構成

```
content/          原稿（コーナーごとのフォルダ。index がコーナーのトップ）
data/staff.json   スタッフ名簿
static/           そのまま公開されるファイル（pdf/ uploads/ ps/ temp/ images/ など）
assets/           デザイン（css / js / トップ写真）
site.config.json  サイト名・連絡先・メニュー・トップページの設定
build.mjs         サイト生成スクリプト
tools/            ひな形（templates.mjs）、プレビュー（serve.mjs）、記事作成（new-news.mjs）
tools/migrate/    旧サイトからの移行記録（旧URL→新URL対応表 redirects.json など。通常は触りません）
_site/            生成された公開用ファイル（自動生成。直接編集しない）
```

## デザインについて

- 写真を画面の横幅いっぱいに使うトップページ。
- 配色は「墨・生成り・金」。金は金沢の金箔と、シンチレーション（放射線が光に変わる現象）の光から。
- 見出しの横にある `¹⁸F` `¹³¹I` `⁹⁹ᵐTc` などは、核医学で使う**核種**の表記をあしらった、このサイトだけの目印です。
- 細い曲線は放射能の**減衰曲線**（半減期）をモチーフにしています。
