#!/usr/bin/env python3
"""旧サイト（PHP + SQLite）から新サイトの content/ ・ data/ ・ static/ を生成する一度きりの移行スクリプト。

    python tools/migrate/migrate_from_old.py  [旧サイトのフォルダ]

通常の更新作業では使いません（移行の記録として残してあります）。
再実行すると content/ 以下の移行済みファイルを上書きするので注意してください。
"""
import sys, os, re, json, html, shutil, sqlite3
from pathlib import Path
from urllib.parse import urlsplit, parse_qs, unquote
from bs4 import BeautifulSoup, Comment

NEW = Path(__file__).resolve().parents[2]
OLD = Path(sys.argv[1]) if len(sys.argv) > 1 else NEW.parent / "current"
CONTENT, DATA, STATIC = NEW / "content", NEW / "data", NEW / "static"
OLD_HOST = re.compile(r"^https?://nucmed\.w3\.kanazawa-u\.ac\.jp", re.I)

# ---------------------------------------------------------------- ページ対応表
# 旧 content.id -> (新セクション, スラッグ, グループ)
SLUGS = {
    1: ("gairai", "index", ""),
    2: ("works", "basedow", "診療"), 3: ("works", "basedow-radioiodine", "診療"),
    4: ("works", "iodine-restriction", "診療"), 78: ("works", "iodine-drugs", "診療"),
    5: ("works", "pregnancy", "診療"), 6: ("works", "radionuclide-therapy", "診療"),
    7: ("works", "esophageal-software", "診療"), 8: ("works", "cardiac-normal-values", "診療"),
    9: ("works", "cardiology", "専門分野"), 10: ("works", "oncology", "専門分野"),
    11: ("works", "neurology", "専門分野"), 12: ("works", "endocrinology", "専門分野"),
    292: ("papers", "2023-2025", "年別"), 253: ("papers", "2022", "年別"), 200: ("papers", "2021", "年別"),
    160: ("papers", "2020", "年別"), 139: ("papers", "2019", "年別"), 116: ("papers", "2018", "年別"),
    101: ("papers", "2017", "年別"), 95: ("papers", "2016", "年別"), 94: ("papers", "2015", "年別"),
    82: ("papers", "2014", "年別"), 14: ("papers", "2013", "年別"), 15: ("papers", "2012", "年別"),
    16: ("papers", "2011", "年別"), 17: ("papers", "2010", "年別"), 18: ("papers", "2009", "年別"),
    19: ("papers", "2008", "年別"), 20: ("papers", "2007", "年別"), 21: ("papers", "2006", "年別"),
    22: ("papers", "2005", "年別"), 23: ("papers", "2004", "年別"), 24: ("papers", "2003", "年別"),
    25: ("papers", "2002", "年別"), 26: ("papers", "2001", "年別"), 30: ("papers", "1995-2000", "年別"),
    229: ("papers", "grants-awards", "研究費・受賞"),
    33: ("papers", "backnumber-1968-2005", "記録・書籍"), 34: ("papers", "kinen30", "記録・書籍"),
    35: ("papers", "ayumi2007", "記録・書籍"), 36: ("papers", "gazo-shindan", "記録・書籍"),
    37: ("papers", "kirokusyu", "記録・書籍"), 38: ("papers", "syoseki", "記録・書籍"),
    329: ("papers", "annualreport", "記録・書籍"),
    93: ("lectures", "residents", "実習・研修・大学院"), 239: ("lectures", "impressions", "実習・研修・大学院"),
    237: ("lectures", "phd", "実習・研修・大学院"), 323: ("lectures", "internship", "実習・研修・大学院"),
    303: ("lectures", "greetings", "実習・研修・大学院"),
    39: ("lectures", "heart-risk-table", "核医学に関する情報"), 40: ("lectures", "fusion-imaging", "核医学に関する情報"),
    41: ("lectures", "pet", "核医学に関する情報"), 43: ("lectures", "cardiac-info", "核医学に関する情報"),
    44: ("lectures", "stunned-hibernating", "核医学に関する情報"), 45: ("lectures", "spect-quantification", "核医学に関する情報"),
    47: ("link", "index", ""), 60: ("conference", "index", ""), 61: ("kenkyukai", "index", ""),
    288: ("kenkyukai", "kanazawa-thyroid", ""),
    62: ("diet", "index", ""), 63: ("diet", "food", ""), 64: ("diet", "week", ""),
    65: ("diet", "restriction", ""), 66: ("diet", "qanda", ""), 67: ("diet", "link", ""),
    393: ("petct", "index", ""),
}
# 旧ページのうち、別ページへ読み替えるもの（重複・準備中）: 旧id -> 新URL
ALIAS = {42: "/works/iodine-restriction/", 46: "/lectures/", 398: "/petct/", 402: "/petct/",
         401: "/petct/", 400: "/petct/", 399: "/petct/", 397: "/petct/"}
SKIP = {291, 396, 77, 13}          # テストページ / トップ・スタッフ（別処理）
SECTION_TITLES = {
    "news": ("新着情報", "News"), "gairai": ("外来診療のご案内", "Outpatient"),
    "works": ("診療・専門分野", "Clinical Practice"), "staff": ("スタッフ紹介", "Staff"),
    "papers": ("論文・発表・研究費・受賞", "Publications"), "lectures": ("実習・研修・大学院・核医学情報", "Education"),
    "link": ("リンク", "Links"), "conference": ("核医学カンファレンス", "Conference"),
    "kenkyukai": ("北陸循環器核医学研究会", "Study Group"), "diet": ("ヨウ素制限の食事療法", "Low-iodine Diet"),
    "kouji": ("進行中の研究に関する公示", "Research Disclosure"), "petct": ("PET/CT検査の書類", "PET/CT Forms"),
    "ets": ("食道通過検査ソフトウェア", "Software"),
}

db = sqlite3.connect(OLD / "sqlite_db" / "data.sqlite3")
db.row_factory = sqlite3.Row
rows = [r for r in db.execute("select * from content where del_flg != 1 order by id")]

def clean_title(t):
    t = html.unescape(html.unescape(t or ""))
    t = re.sub(r"</?red>", "", t).replace("​", "").replace("　", " ")
    return re.sub(r"\s+", " ", t).strip()

# ---------------------------------------------------------------- 新URLの割り当て
pages = {}          # id -> dict(section, slug, url, title, ...)
by_name = {}        # 旧 data_name -> 新URL
for r in rows:
    i, name = r["id"], r["data_name"] or ""
    if i in SKIP or i in ALIAS:
        continue
    title, date = clean_title(r["title"]), (r["disp_date"] or "").strip()
    if name.startswith("news"):
        slug = f"{date or '2014-01-01'}-n{i}"
        p = dict(section="news", slug=slug, group="", order=None)
    elif name.startswith("kouji"):
        p = dict(section="kouji", slug=f"k{i}", group="終了した研究" if r["list_flg"] == 1 else "進行中の研究", order=r["disp_num"])
    elif i in SLUGS:
        s, slug, g = SLUGS[i]
        p = dict(section=s, slug=slug, group=g, order=r["disp_num"])
    else:
        print("!! 未割り当て（スキップ）:", i, name, title)
        continue
    p.update(id=i, name=name, title=title, date=date, row=r)
    p["url"] = f"/{p['section']}/" if p["slug"] == "index" else f"/{p['section']}/{p['slug']}/"
    pages[i] = p
    by_name[name] = p["url"]
for i, u in ALIAS.items():
    r = next((r for r in rows if r["id"] == i), None)
    if r: by_name[r["data_name"]] = u

EXTRA_PHP = {"/ets/esop_software.php": "/ets/", "/conference/case20121117.php": "/conference/case20121117/",
             "/index.php": "/", "/works/works/data02.php": "/works/basedow-radioiodine/", "/index_test.php": "/", "/home.html": "/", "/home_j.html": "/"}
unresolved, used_files, redirects = set(), set(), {}

def resolve_old(path, query):
    """旧サイト内URL -> 新URL（ページの場合）。ファイルの場合は None。"""
    q = parse_qs(query)
    for key in ("d_no", "news_id"):
        if key in q and q[key][0].isdigit():
            i = int(q[key][0])
            if i in pages: return pages[i]["url"]
            if i in ALIAS: return ALIAS[i]
    sec = path.strip("/").split("/")[0] if path.strip("/") else ""
    if "case" in q: return f"/conference/case{q['case'][0]}/"
    if "nen" in q: return by_name.get(f"papers_detail_{q['nen'][0]}", "/papers/")
    if "data_name" in q:
        n = q["data_name"][0]
        return by_name.get(n) or (f"/{n}/" if n in SECTION_TITLES else "/")
    if path in EXTRA_PHP: return EXTRA_PHP[path]
    if path in ("", "/"): return "/"
    if path.endswith("/") or path.endswith("/index.php"):
        s = path.strip("/").replace("/index.php", "").replace("index.php", "")
        if s in SECTION_TITLES: return f"/{s}/"
        if s == "": return "/"
    m = re.match(r"^/(\w+)/(\w+)\.php$", path)
    if m:
        a, b = m.groups()
        for n in (f"{a}_{b}", f"{a}_detail_d_no{b[-2:]}"):
            if n in by_name: return by_name[n]
        if b == "detail" and a in SECTION_TITLES: return f"/{a}/"
    if path.endswith(".php"):
        unresolved.add(path + ("?" + query if query else ""))
        return "/"
    return None

def fix_url(u, base):
    """本文中の href / src を新サイト用（/ 始まり）に書き換える。"""
    u = u.strip()
    if not u or u.startswith(("#", "mailto:", "tel:", "javascript:", "data:")):
        return u
    if OLD_HOST.match(u):
        u = OLD_HOST.sub("", u) or "/"
    elif re.match(r"^(https?:)?//", u) or re.match(r"^[a-z]+:", u, re.I):
        return u                                    # 外部リンクはそのまま
    sp = urlsplit(u)
    path = sp.path
    if not path.startswith("/"):                    # 相対パスは旧ページの場所を基準に解決
        path = os.path.normpath(os.path.join(base, path)).replace("\\", "/")
        if sp.path.endswith("/") and not path.endswith("/"): path += "/"
        if not path.startswith("/"): path = "/" + path.lstrip("./")
    frag = "#" + sp.fragment if sp.fragment else ""
    new = resolve_old(path, sp.query)
    if new is not None:
        return new + frag
    path = unquote(path)
    src = OLD / path.lstrip("/")
    if path.startswith("/manage/kcfinder/upload/"):
        path = "/uploads/" + path[len("/manage/kcfinder/upload/"):]
    if src.is_file():
        used_files.add((src, path))
    elif src.is_dir():
        used_files.add((src, path))
    else:
        unresolved.add("ファイルなし: " + path)
    return path + frag

DROP_PROPS = {"font-family", "white-space-collapse", "white-space", "box-sizing", "cursor", "line-height",
              "margin", "padding", "font-variant-ligatures", "font-variant-caps", "orphans", "widows",
              "text-decoration-thickness", "text-decoration-style", "text-decoration-color", "letter-spacing",
              "word-spacing", "text-indent", "text-transform", "-webkit-text-stroke-width", "caret-color",
              "font-style", "font-weight", "outline", "border", "vertical-align", "overflow-wrap", "word-break",
              "list-style", "text-size-adjust", "-webkit-text-size-adjust", "font-variant-numeric",
              "font-variant-east-asian", "font-variant-alternates", "font-variant-position", "font-stretch",
              "font-kerning", "font-optical-sizing", "font-feature-settings", "font-variation-settings",
              "font-size-adjust", "font-variant-emoji", "float: none", "display: inline !important"}
KEEP_BOLD = re.compile(r"font-weight\s*:\s*(bold|[6-9]00)")
PLAIN_COLORS = {"rgb(51,51,51)", "rgb(0,0,0)", "#333", "#333333", "#000", "#000000", "rgb(34,34,34)",
                "rgb(255,255,255)", "rgb(5,5,5)", "rgb(8,8,9)", "rgb(28,30,33)", "rgb(15,20,25)", "rgb(77,77,77)"}

def clean_style(tag):
    st = tag.get("style")
    if not st: return
    out = []
    bold = bool(KEEP_BOLD.search(st)) and tag.name not in ("b", "strong", "th", "h2", "h3", "h4")
    for decl in st.split(";"):
        if ":" not in decl: continue
        k, v = [x.strip() for x in decl.split(":", 1)]
        kl, vn = k.lower(), v.lower().replace(" ", "")
        if kl in DROP_PROPS: continue
        if kl in ("background-color", "background", "color") and vn in PLAIN_COLORS | {"#fff", "#ffffff", "transparent", "initial"}: continue
        if kl == "font-size":
            m = re.match(r"([\d.]+)px", vn)
            if m and 11 <= float(m.group(1)) <= 17: continue
            if vn in ("100%", "medium", "1em"): continue
        if kl == "text-align" and vn in ("start", "left") : continue
        if tag.name == "img" and kl in ("color", "text-align", "font-size"): continue
        if kl == "display" and vn == "inline": continue
        if kl == "float" and vn == "none": continue
        out.append(f"{k}: {v}")
    if bold: out.append("font-weight: bold")
    if out: tag["style"] = "; ".join(out)
    else: del tag["style"]

def clean_html(raw, base):
    raw = html.unescape(raw or "")
    raw = raw.replace("​", "")
    soup = BeautifulSoup(raw, "html.parser")
    for c in soup.find_all(string=lambda s: isinstance(s, Comment)): c.extract()
    for t in soup.find_all(["script", "style", "link", "meta"]): t.decompose()
    for t in soup.find_all(True):
        clean_style(t)
        for a in ("href", "src"):
            if t.has_attr(a): t[a] = fix_url(t[a], base)
        for a in ("align", "border", "cellpadding", "cellspacing", "data-cke-saved-href", "data-cke-saved-src", "hspace", "vspace"):
            if t.has_attr(a) and not (t.name in ("td", "th", "p", "div") and a == "align"): del t[a]
        if t.name == "a":
            if t.get("target") == "_blank": t["rel"] = "noopener"
            if "img_link" in (t.get("class") or []) and t.get("rel") == ["thumbnail_pic"]: del t["rel"]
        if t.name == "img" and not t.has_attr("alt"): t["alt"] = ""
        if t.name == "font":
            t.name = "span"
            for a in ("face", "size"):
                if t.has_attr(a): del t[a]
            if t.has_attr("color"): t["style"] = f"color: {t['color']}"; del t["color"]
    # 属性のなくなった span を外す（複数回）
    for _ in range(4):
        for t in soup.find_all("span"):
            if not t.attrs: t.unwrap()
    out = str(soup)
    out = re.sub(r"<a [^>]*href=\"#\"[^>]*>\s*<img[^>]*ArrowUp\.gif[^>]*>\s*</a>", "", out)
    out = re.sub(r"\n{3,}", "\n\n", out).strip()
    return out, soup

def first_image(soup):
    for im in soup.find_all("img"):
        s = im.get("src", "")
        if s.startswith("/uploads/") and not re.search(r"QR_|icon_|arrow", s): return s
    return ""

def fm(d):
    lines = ["---"]
    for k, v in d.items():
        if v in (None, "", False): continue
        lines.append(f"{k}: {str(v).lower() if isinstance(v, bool) else v}")
    return "\n".join(lines) + "\n---\n"

def write(path, meta, body):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(fm(meta) + body.strip() + "\n", encoding="utf-8", newline="\n")

# ---------------------------------------------------------------- ページ書き出し
count = 0
for p in pages.values():
    r = p["row"]
    base = "/" + p["section"] + "/"
    body, soup = clean_html("".join((r[k] or "") for k in ("text1", "text2", "text3")), base)
    meta = {"title": p["title"], "date": p["date"] if p["section"] == "news" else "",
            "group": p["group"], "order": p["order"]}
    if p["section"] == "news":
        meta["image"] = first_image(soup)
    elif p["date"]:
        meta["updated"] = p["date"]
    meta["old_id"] = p["id"]
    write(CONTENT / p["section"] / (p["slug"] + ".html"), meta, body)
    count += 1
    # 旧URL -> 新URL
    if p["section"] == "news":
        redirects[f"/news/detail.php?news_id={p['id']}"] = p["url"]
    else:
        redirects[f"/{p['section']}/detail.php?d_no={p['id']}"] = p["url"]
for i, u in ALIAS.items(): redirects[f"/detail.php?d_no={i}"] = u

# PHPに直接書かれていた2ページ
def php_static(rel, cut_after):
    s = (OLD / rel).read_text(encoding="utf-8", errors="replace")
    s = s.split(cut_after, 1)[-1].replace("<?=$dir?>", "/")
    s = re.sub(r"<\?.*?\?>", "", s, flags=re.S)
    return s
body, _ = clean_html(php_static("conference/case20121117.php", "元データ ここから"), "/conference/")
if len(body) < 200:
    body, _ = clean_html(re.sub(r"<\?.*?\?>", "", (OLD / "conference/case20121117.php").read_text(encoding="utf-8", errors="replace"), flags=re.S), "/conference/")
trim = lambda b: re.sub(r"\*/\s*\?&gt;", "", b[max(b.find('<div id="second_area">'), 0):]).strip()
body = trim(body)
write(CONTENT / "conference" / "case20121117.html", {"title": "核医学カンファレンス 症例（2012年11月17日）", "hidden": True}, body)
raw = re.sub(r"<\?.*?\?>", "", (OLD / "ets/esop_software.php").read_text(encoding="utf-8", errors="replace").replace("<?=$dir?>", "/"), flags=re.S)
body, _ = clean_html(raw, "/ets/")
body = trim(body)
write(CONTENT / "ets" / "index.html", {"title": "New Software Algorithm for Esophageal Transit Study", "hidden": True}, body)
redirects.update({"/ets/esop_software.php": "/ets/", "/conference/detail.php?case=20121117": "/conference/case20121117/"})

# ---------------------------------------------------------------- スタッフ -> data/staff.json
staff_raw = html.unescape(next(r for r in rows if r["id"] == 13)["text1"])
soup = BeautifulSoup(staff_raw, "html.parser")
groups, cur = [], {"title": "スタッフ", "members": []}
groups.append(cur)
def text_of(el): return re.sub(r"\s+", " ", el.get_text(" ", strip=True)).strip()
for el in soup.find_all(["h4", "table"]):
    if el.name == "h4" and not el.find_parent("table"):
        cur = {"title": text_of(el).replace(" (", "（").replace("(", "（").replace(")", "）"), "members": []}
        groups.append(cur); continue
    if el.name != "table": continue
    m = {}
    img = el.find("img")
    if img: m["photo"] = fix_url(img["src"], "/staff/")
    head = el.find("h4") or el.find("p")
    eigo = head.find(class_="eigo")
    full = text_of(head)
    mm = re.match(r"^(.*?)\s*（\s*(.*?)\s*）\s*$", full)
    m["name"], m["name_en"] = (mm.group(1).strip(), mm.group(2).strip()) if mm else (full, "")
    a = head.find("a")
    if a: m["url"] = fix_url(a["href"], "/staff/")
    role = el.find(class_="yakusyoku_p")
    if role:
        for t in role.find_all(True):
            clean_style(t)
            if t.has_attr("href"): t["href"] = fix_url(t["href"], "/staff/")
        for t in role.find_all("span"):
            if not t.attrs: t.unwrap()
        m["role"] = re.sub(r"\s+", " ", role.decode_contents()).strip()
    links, notes = [], []
    for p_ in el.find("td").find_all("p", recursive=False):
        if p_ is head or p_ is role: continue
        t = text_of(p_)
        if not t: continue
        if t.startswith("専門分野"):
            m["specialty"] = re.sub(r"^専門分野\s*[：:]\s*", "", t)
        elif "shikaku_p" in (p_.get("class") or []) and p_.find("a"):
            for a_ in p_.find_all("a"): links.append({"label": text_of(a_), "url": fix_url(a_["href"], "/staff/")})
        else:
            for t_ in p_.find_all(True):
                clean_style(t_)
                if t_.has_attr("href"): t_["href"] = fix_url(t_["href"], "/staff/")
            notes.append(re.sub(r"\s+", " ", p_.decode_contents()).strip())
    if links: m["links"] = links
    if notes: m["note"] = "<br>".join(notes)
    cur["members"].append(m)
DATA.mkdir(exist_ok=True)
(DATA / "staff.json").write_text(json.dumps(groups, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")

# トップページ旧本文は参考用に保存
top, _ = clean_html(next(r for r in rows if r["id"] == 77)["text1"], "/")
(NEW / "tools" / "migrate" / "old_top_page.html").write_text(top, encoding="utf-8")

# ---------------------------------------------------------------- ファイルのコピー
WHOLE_DIRS = {"pdf", "ps", "temp", "NMC", "manuscripts"}       # 参照があれば丸ごとコピーするフォルダ
copied, whole = 0, set()
for src, dst in sorted(used_files, key=lambda x: str(x[1])):
    top_dir = dst.strip("/").split("/")[0]
    if top_dir in WHOLE_DIRS:
        whole.add(top_dir); continue
    if src.is_dir(): continue
    out = STATIC / dst.lstrip("/")
    out.parent.mkdir(parents=True, exist_ok=True)
    if not out.exists() or out.stat().st_size != src.stat().st_size:
        shutil.copy2(src, out)
    copied += 1
for d in sorted(whole):
    shutil.copytree(OLD / d, STATIC / d, dirs_exist_ok=True,
                    ignore=shutil.ignore_patterns("*.php", ".htaccess", "*_20??????", "Thumbs.db", ".DS_Store"))
shutil.copy2(OLD / "favicon.ico", STATIC / "favicon.ico")

(NEW / "tools" / "migrate" / "redirects.json").write_text(
    json.dumps(dict(sorted(redirects.items())), ensure_ascii=False, indent=1), encoding="utf-8")
(NEW / "tools" / "migrate" / "unresolved.txt").write_text("\n".join(sorted(unresolved)), encoding="utf-8")
print(f"ページ {count} 件 / スタッフ {sum(len(g['members']) for g in groups)} 名 / 個別ファイル {copied} 件 / 丸ごとコピー {sorted(whole)}")
print(f"未解決リンク {len(unresolved)} 件 -> tools/migrate/unresolved.txt")
